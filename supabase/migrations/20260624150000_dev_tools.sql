-- Choart schema — 16: TEMPORARY dev-only test helpers.
--
-- ⚠️  REMOVE BEFORE PRODUCTION. ⚠️
-- These RPCs exist purely to exercise the reward/streak loop without waiting on
-- real-world time or grinding chores. They deliberately bypass the server-side
-- limits that the real flow enforces (one accessory spin per calendar day; animal
-- spins earned only at 5-day streak milestones). They are paired with a
-- __DEV__-gated panel on the Rewards screen and have no production callers.
--
-- Every function below is SECURITY DEFINER and only ever touches the *caller's*
-- own rows (auth.uid()), so a leaked grant can't be used to tamper with other
-- users' data — but they should still be dropped before any real release.

-- Resolve the caller's household the same way the real RPCs do (first joined).
create or replace function public.dev_household()
returns uuid
language sql
security definer
set search_path = public
as $$
  select household_id
  from public.household_members
  where user_id = auth.uid()
  order by joined_at asc
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- dev_reset_accessory_spin — clear today's spin_history rows for the caller so
-- the once-per-day accessory wheel becomes spinnable again immediately.
-- ---------------------------------------------------------------------------
create or replace function public.dev_reset_accessory_spin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from public.spin_history
  where user_id = auth.uid() and spin_date = current_date;
end;
$$;

-- ---------------------------------------------------------------------------
-- dev_grant_animal_spins — bank n animal spins (default 1) without needing a
-- real streak milestone. Creates the streak row if the caller has none yet.
-- ---------------------------------------------------------------------------
create or replace function public.dev_grant_animal_spins(p_count integer default 1)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid := public.dev_household();
  v_avail     integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if v_household is null then raise exception 'no household'; end if;

  insert into public.streaks (user_id, household_id, animal_spins_available)
  values (auth.uid(), v_household, greatest(0, p_count))
  on conflict (user_id, household_id) do update
    set animal_spins_available = greatest(0, public.streaks.animal_spins_available + p_count),
        updated_at = now()
  returning animal_spins_available into v_avail;

  return v_avail;
end;
$$;

-- ---------------------------------------------------------------------------
-- dev_set_streak — force the caller's current streak to an arbitrary value,
-- anchored at today, so the Chart's streak chip and "days to next spin" can be
-- tested at any point.
-- NOTE: superseded by migration 18 (20260625130000), which makes this also bank
-- one animal spin per 5-day milestone the streak climbs across, matching the real
-- complete_chore flow. The version below is the original (no banking).
-- ---------------------------------------------------------------------------
create or replace function public.dev_set_streak(p_streak integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid := public.dev_household();
  v_val       integer := greatest(0, p_streak);
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if v_household is null then raise exception 'no household'; end if;

  insert into public.streaks (user_id, household_id, current_streak, longest_streak, last_completed_on)
  values (auth.uid(), v_household, v_val, v_val, current_date)
  on conflict (user_id, household_id) do update
    set current_streak    = v_val,
        longest_streak    = greatest(public.streaks.longest_streak, v_val),
        last_completed_on = current_date,
        updated_at        = now();

  return v_val;
end;
$$;

-- ---------------------------------------------------------------------------
-- dev_reset_rewards — strip everything the caller has won so both wheels have a
-- full pool to draw from again. Keeps the free starter animal (re-granting it)
-- so the avatar never ends up empty.
-- ---------------------------------------------------------------------------
create or replace function public.dev_reset_rewards()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  delete from public.user_cosmetics where user_id = auth.uid();
  delete from public.user_animals   where user_id = auth.uid();
  delete from public.spin_history    where user_id = auth.uid();

  perform public.grant_starter_animal();
end;
$$;

-- Grant to signed-in users only (dev convenience; revoke/drop before release).
revoke all on function public.dev_household()              from public, anon;
revoke all on function public.dev_reset_accessory_spin()   from public, anon;
revoke all on function public.dev_grant_animal_spins(integer) from public, anon;
revoke all on function public.dev_set_streak(integer)      from public, anon;
revoke all on function public.dev_reset_rewards()          from public, anon;
grant execute on function public.dev_reset_accessory_spin()   to authenticated;
grant execute on function public.dev_grant_animal_spins(integer) to authenticated;
grant execute on function public.dev_set_streak(integer)      to authenticated;
grant execute on function public.dev_reset_rewards()          to authenticated;
