-- Choart schema — 15: two separate spin wheels.
--
-- The single daily_spin() that drew from a combined cosmetic+animal pool is
-- split into two wheels with different unlock rules:
--   * accessory_spin() — one free spin per day, draws avatar cosmetics only.
--   * animal_spin()    — earned, not daily. You bank one animal spin each time
--                        your completion streak reaches a new multiple of 5,
--                        and spend it here to draw a new animal.
--
-- The accessory wheel keeps using spin_history's unique (user_id, spin_date)
-- index as its daily limiter. The animal wheel's limiter is a per-user counter,
-- streaks.animal_spins_available, topped up by complete_chore at each milestone.

-- ---------------------------------------------------------------------------
-- Banked animal spins live on the streak that earns them (per user, per house,
-- matching where complete_chore advances the streak).
-- ---------------------------------------------------------------------------
alter table public.streaks
  add column animal_spins_available integer not null default 0
    check (animal_spins_available >= 0);

-- ---------------------------------------------------------------------------
-- complete_chore — same as migration 08, but now grants one banked animal spin
-- whenever the completer's streak advances onto a new multiple of 5 days. The
-- grant is gated on the streak actually *advancing* (v_new > v_old), so a second
-- completion on the same day never re-grants, and a reset back down to 1 only
-- pays out again after climbing to 5 once more.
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

  -- Already completed this period → no double counting; return current meter.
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

  -- Compute the new streak value (once per day) from the prior state.
  select current_streak, last_completed_on into v_old, v_last
    from public.streaks
    where user_id = auth.uid() and household_id = v_chore.household_id;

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
-- accessory_spin — one free spin per day, avatar cosmetics only. Mirrors the
-- retired daily_spin's daily-limit handling (spin_history unique index) and its
-- Efraimidis–Spirakis weighted draw, but the pool excludes animals.
--   Returns { kind: 'cosmetic', key, name, rarity, slot } on a win,
--           { kind: 'none' } when every cosmetic is already owned.
--   Raises 'already spun today' on the second call within a calendar day.
-- ---------------------------------------------------------------------------
create or replace function public.accessory_spin()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_household uuid;
  v_date      date := current_date;
  v_id        uuid;
  v_key       text;
  v_name      text;
  v_rarity    public.cosmetic_rarity;
  v_slot      text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select household_id into v_household
  from public.household_members
  where user_id = v_uid
  order by joined_at asc
  limit 1;
  if v_household is null then raise exception 'no household'; end if;

  -- Daily limit: the (user_id, spin_date) unique index rejects a second spin.
  begin
    insert into public.spin_history (user_id, household_id, spin_date)
    values (v_uid, v_household, v_date);
  exception when unique_violation then
    raise exception 'already spun today';
  end;

  select c.id, c.key, c.name, c.rarity, c.slot
    into v_id, v_key, v_name, v_rarity, v_slot
  from public.cosmetics c
  where c.is_spinnable and c.target = 'avatar' and c.weight > 0
    and not exists (
      select 1 from public.user_cosmetics uc
      where uc.user_id = v_uid and uc.cosmetic_id = c.id
    )
  order by -ln(1 - random()) / c.weight
  limit 1;

  -- Pool exhausted: the spin is still spent (recorded above); award nothing.
  if v_id is null then
    return json_build_object('kind', 'none');
  end if;

  insert into public.user_cosmetics (user_id, cosmetic_id, source, equipped)
  values (v_uid, v_id, 'spin', false)
  on conflict (user_id, cosmetic_id) do nothing;
  update public.spin_history set awarded_cosmetic_id = v_id
    where user_id = v_uid and spin_date = v_date;

  return json_build_object(
    'kind',   'cosmetic',
    'key',    v_key,
    'name',   v_name,
    'rarity', v_rarity,
    'slot',   v_slot
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- animal_spin — spend one banked animal spin (earned at each 5-day streak
-- milestone) to draw a new animal. Not daily-limited; the limiter is the
-- streaks.animal_spins_available counter, which we lock + decrement so two
-- concurrent calls can't both spend the same banked spin.
--   Returns { kind: 'animal', key, name, rarity, slot: null } on a win,
--           { kind: 'none' } when every animal is already owned.
--   Raises 'no animal spins' when the counter is empty.
-- ---------------------------------------------------------------------------
create or replace function public.animal_spin()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_household uuid;
  v_avail     integer;
  v_id        uuid;
  v_key       text;
  v_name      text;
  v_rarity    public.cosmetic_rarity;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select household_id into v_household
  from public.household_members
  where user_id = v_uid
  order by joined_at asc
  limit 1;
  if v_household is null then raise exception 'no household'; end if;

  -- Lock the streak row so the balance check + decrement are atomic.
  select animal_spins_available into v_avail
  from public.streaks
  where user_id = v_uid and household_id = v_household
  for update;

  if coalesce(v_avail, 0) <= 0 then
    raise exception 'no animal spins';
  end if;

  update public.streaks
    set animal_spins_available = animal_spins_available - 1,
        updated_at = now()
  where user_id = v_uid and household_id = v_household;

  select a.id, a.key, a.name, a.rarity
    into v_id, v_key, v_name, v_rarity
  from public.animals a
  where a.is_spinnable and a.weight > 0
    and not exists (
      select 1 from public.user_animals ua
      where ua.user_id = v_uid and ua.animal_id = a.id
    )
  order by -ln(1 - random()) / a.weight
  limit 1;

  -- Pool exhausted: the banked spin is still spent; award nothing.
  if v_id is null then
    return json_build_object('kind', 'none');
  end if;

  insert into public.user_animals (user_id, animal_id, source, selected)
  values (v_uid, v_id, 'spin', false)
  on conflict (user_id, animal_id) do nothing;

  return json_build_object(
    'kind',   'animal',
    'key',    v_key,
    'name',   v_name,
    'rarity', v_rarity,
    'slot',   null
  );
end;
$$;

-- The combined wheel is retired; its callers now use the two wheels above.
drop function if exists public.daily_spin();

-- Lock execution to signed-in users (consistent with migrations 02 / 08 / 10).
revoke all on function public.accessory_spin() from public, anon;
revoke all on function public.animal_spin()    from public, anon;
grant execute on function public.accessory_spin() to authenticated;
grant execute on function public.animal_spin()    to authenticated;
