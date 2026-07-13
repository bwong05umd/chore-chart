-- Choart schema — 25: in-app purchases (consumable spins + streak restore).
--
-- Two paid actions, both fulfilled SERVER-SIDE so a modified client can't mint
-- free currency:
--   * Buy 5 animal spins  → grant_animal_spins()  tops up streaks.animal_spins_available.
--   * Restore a streak    → restore_streak_for()  bridges a broken streak.
--
-- The app initiates the purchase through RevenueCat (StoreKit / Play Billing);
-- RevenueCat then calls the `revenuecat-webhook` edge function, which is the
-- ONLY caller of the two grant functions below (they are granted to service_role
-- and revoked from authenticated/anon). The webhook resolves which household to
-- credit from the buyer's `active_household_id` RevenueCat subscriber attribute.
--
-- The app only ever READS restore eligibility (streak_restore_status) and, after
-- a purchase, re-reads the streak to see the grant land.

-- ---------------------------------------------------------------------------
-- A streak can be "lost" (a full day missed) before complete_chore next runs to
-- reset it to 1. To keep the loss restorable even after a post-break completion
-- has already reset current_streak, we snapshot the broken value.
-- ---------------------------------------------------------------------------
alter table public.streaks
  add column if not exists lost_streak integer not null default 0
    check (lost_streak >= 0),
  add column if not exists lost_on date;

-- ---------------------------------------------------------------------------
-- complete_chore — unchanged behavior, plus: when a completion lands after a
-- gap (the streak had broken), snapshot the pre-break streak into
-- lost_streak/lost_on so a paid restore can still recover it within a grace
-- window. Mirrors migration 15's body otherwise.
-- ---------------------------------------------------------------------------
create or replace function public.complete_chore(p_chore_id uuid)
returns public.house_meter
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chore  public.chores;
  v_period date;
  v_meter  public.house_meter;
  v_today  date := current_date;
  v_old    integer;
  v_last   date;
  v_new    integer;
  v_broke  boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into v_chore from public.chores where id = p_chore_id;
  if v_chore.id is null then raise exception 'chore not found'; end if;
  if not public.is_household_member(v_chore.household_id) then
    raise exception 'not a household member';
  end if;

  v_period := public.period_start_for(v_chore.cadence, v_today);

  insert into public.chore_completions (chore_id, household_id, completed_by, period_start)
  values (p_chore_id, v_chore.household_id, auth.uid(), v_period)
  on conflict (chore_id, period_start) do nothing;

  if not found then
    select * into v_meter from public.house_meter
      where household_id = v_chore.household_id;
    return v_meter;
  end if;

  update public.house_meter
    set value = least(100, value + 4),
        mood = case
          when least(100, value + 4) >= 66 then 'thriving'::public.meter_mood
          when least(100, value + 4) >= 33 then 'content'::public.meter_mood
          else 'wilting'::public.meter_mood
        end,
        updated_at = now()
  where household_id = v_chore.household_id
  returning * into v_meter;

  select current_streak, last_completed_on into v_old, v_last
    from public.streaks
    where user_id = auth.uid() and household_id = v_chore.household_id;

  -- The streak broke if the last completion was before yesterday (a full day
  -- with no completion). Snapshot it so a restore can recover it.
  v_broke := v_last is not null and v_last < v_today - 1 and coalesce(v_old, 0) > 0;

  v_new := case
    when v_last is null        then 1                 -- first completion ever
    when v_last = v_today      then v_old             -- already counted today
    when v_last = v_today - 1  then v_old + 1         -- consecutive day
    else 1                                            -- streak broken, restart
  end;

  insert into public.streaks (user_id, household_id, current_streak, longest_streak, last_completed_on)
  values (auth.uid(), v_chore.household_id, v_new, v_new, v_today)
  on conflict (user_id, household_id) do update
    set current_streak    = v_new,
        longest_streak    = greatest(public.streaks.longest_streak, v_new),
        last_completed_on = v_today,
        lost_streak       = case when v_broke then v_old else public.streaks.lost_streak end,
        lost_on           = case when v_broke then v_today else public.streaks.lost_on end,
        updated_at        = now();

  -- Reached a new 5-day milestone today → bank one animal spin.
  if v_new > coalesce(v_old, 0) and v_new % 5 = 0 then
    update public.streaks
      set animal_spins_available = animal_spins_available + 1
      where user_id = auth.uid() and household_id = v_chore.household_id;
  end if;

  return v_meter;
end;
$$;

-- ---------------------------------------------------------------------------
-- Days after a loss during which a paid restore is still offered. Past this the
-- streak is considered gone for good.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- streak_restore_status — read-only: is there a streak worth restoring for this
-- user in this household, and how big was it? Two cases:
--   * Lazy break — current_streak still holds the value; last completion is
--     older than yesterday (complete_chore hasn't reset it yet).
--   * Already reset — a completion after the break reset current_streak, but the
--     pre-break value is snapshotted in lost_streak/lost_on (within grace).
-- Returns { restorable, streak, since } where `since` identifies the specific
-- loss (its date) so the client can suppress the prompt once per loss.
-- ---------------------------------------------------------------------------
create or replace function public.streak_restore_status(p_household_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_grace   integer := 2;       -- days a loss remains restorable
  v_cur     integer;
  v_last    date;
  v_lost    integer;
  v_lost_on date;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if not public.is_household_member(p_household_id) then
    raise exception 'not a household member';
  end if;

  select current_streak, last_completed_on, lost_streak, lost_on
    into v_cur, v_last, v_lost, v_lost_on
  from public.streaks
  where user_id = v_uid and household_id = p_household_id;

  -- Lazy break: a real streak whose last completion is older than yesterday.
  if coalesce(v_cur, 0) > 0 and v_last is not null and v_last < current_date - 1 then
    return json_build_object('restorable', true, 'streak', v_cur, 'since', v_last);
  end if;

  -- Already reset by a later completion, but snapshot is still in grace.
  if coalesce(v_lost, 0) > 0 and v_lost_on is not null
     and v_lost_on >= current_date - v_grace
     and coalesce(v_cur, 0) < v_lost then
    return json_build_object('restorable', true, 'streak', v_lost, 'since', v_lost_on);
  end if;

  return json_build_object('restorable', false, 'streak', 0, 'since', null);
end;
$$;

-- ---------------------------------------------------------------------------
-- restore_streak_for — SERVICE ROLE ONLY. Called by the webhook after a paid
-- streak-restore purchase. Bridges the broken streak so it continues, then
-- clears the snapshot. Idempotent-ish: a no-op when nothing is restorable.
--   Returns { restored, streak }.
-- ---------------------------------------------------------------------------
create or replace function public.restore_streak_for(p_user_id uuid, p_household_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grace   integer := 2;
  v_cur     integer;
  v_last    date;
  v_lost    integer;
  v_lost_on date;
  v_new     integer;
  v_set_on  date;
begin
  -- Lock the streak row so concurrent fulfillment can't double-apply.
  select current_streak, last_completed_on, lost_streak, lost_on
    into v_cur, v_last, v_lost, v_lost_on
  from public.streaks
  where user_id = p_user_id and household_id = p_household_id
  for update;

  if not found then
    return json_build_object('restored', false, 'streak', 0);
  end if;

  -- Lazy break: keep current_streak, pretend yesterday was completed.
  if coalesce(v_cur, 0) > 0 and v_last is not null and v_last < current_date - 1 then
    update public.streaks
      set last_completed_on = current_date - 1,
          lost_streak = 0, lost_on = null, updated_at = now()
    where user_id = p_user_id and household_id = p_household_id;
    return json_build_object('restored', true, 'streak', v_cur);
  end if;

  -- Already reset: recover the snapshotted value. If they've already completed
  -- today, the restored streak should sit one above the snapshot.
  if coalesce(v_lost, 0) > 0 and v_lost_on is not null
     and v_lost_on >= current_date - v_grace
     and coalesce(v_cur, 0) < v_lost then
    if v_last = current_date then
      v_new := v_lost + 1; v_set_on := current_date;
    else
      v_new := v_lost; v_set_on := current_date - 1;
    end if;
    update public.streaks
      set current_streak = v_new,
          longest_streak = greatest(longest_streak, v_new),
          last_completed_on = v_set_on,
          lost_streak = 0, lost_on = null, updated_at = now()
    where user_id = p_user_id and household_id = p_household_id;
    return json_build_object('restored', true, 'streak', v_new);
  end if;

  return json_build_object('restored', false, 'streak', 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- grant_animal_spins — SERVICE ROLE ONLY. Called by the webhook after a paid
-- spin purchase. Tops up the household's banked animal spins (creating the
-- streak row if the buyer has none yet). Returns the new balance.
-- ---------------------------------------------------------------------------
create or replace function public.grant_animal_spins(
  p_user_id uuid, p_household_id uuid, p_count integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_avail integer;
begin
  if p_count is null or p_count <= 0 then
    raise exception 'count must be positive';
  end if;

  insert into public.streaks (user_id, household_id, animal_spins_available)
  values (p_user_id, p_household_id, p_count)
  on conflict (user_id, household_id) do update
    set animal_spins_available = public.streaks.animal_spins_available + p_count,
        updated_at = now()
  returning animal_spins_available into v_avail;

  return v_avail;
end;
$$;

-- ---------------------------------------------------------------------------
-- purchase_events — webhook idempotency ledger. RLS on with no policies, so the
-- service role (which bypasses RLS) can write and clients can never read it.
-- ---------------------------------------------------------------------------
create table if not exists public.purchase_events (
  event_id     text primary key,
  user_id      uuid,
  household_id uuid,
  product_id   text,
  event_type   text,
  processed_at timestamptz not null default now()
);

alter table public.purchase_events enable row level security;

-- ---------------------------------------------------------------------------
-- Grants. Read-only status is for signed-in users; the two grant functions are
-- service-role only (the webhook). create-or-replace preserves prior ACLs, so
-- re-assert them explicitly.
-- ---------------------------------------------------------------------------
revoke all on function public.streak_restore_status(uuid)        from public, anon;
grant execute on function public.streak_restore_status(uuid)     to authenticated;

revoke all on function public.restore_streak_for(uuid, uuid)            from public, anon, authenticated;
revoke all on function public.grant_animal_spins(uuid, uuid, integer)   from public, anon, authenticated;
grant execute on function public.restore_streak_for(uuid, uuid)          to service_role;
grant execute on function public.grant_animal_spins(uuid, uuid, integer) to service_role;
