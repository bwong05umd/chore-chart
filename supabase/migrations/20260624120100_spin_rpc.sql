-- Choart schema — 10: the daily spin RPC + starter-animal grant.
--
-- daily_spin() is the single safe write path for the reward loop. It enforces
-- the one-spin-per-day invariant server-side (via spin_history's unique
-- constraint), draws a weighted reward from the union of unowned avatar
-- cosmetics + unowned animals, records ownership, and returns the award as JSON.

-- ---------------------------------------------------------------------------
-- grant_starter_animal — idempotently give the caller the free Capybara,
-- selected as their active avatar. Called from the Rewards screen on first
-- visit so both new and existing users get a starter without a data migration.
-- ---------------------------------------------------------------------------
create or replace function public.grant_starter_animal()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_animal uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select id into v_animal from public.animals where key = 'capybara';
  if v_animal is null then return; end if;

  insert into public.user_animals (user_id, animal_id, source, selected)
  values (v_uid, v_animal, 'starter', true)
  on conflict (user_id, animal_id) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- daily_spin — one free spin per day. Returns JSON:
--   { kind: 'cosmetic'|'animal', key, name, rarity, slot }  on a win, or
--   { kind: 'none' }                                        when everything owned.
-- Raises 'already spun today' on the second call within a calendar day.
-- ---------------------------------------------------------------------------
create or replace function public.daily_spin()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_household uuid;
  v_date      date := current_date;
  v_kind      text;
  v_id        uuid;
  v_key       text;
  v_name      text;
  v_rarity    public.cosmetic_rarity;
  v_slot      text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  -- The caller's household (MVP: first one joined, matching lib/household.tsx).
  select household_id into v_household
  from public.household_members
  where user_id = v_uid
  order by joined_at asc
  limit 1;
  if v_household is null then raise exception 'no household'; end if;

  -- Enforce the daily limit: the (user_id, spin_date) unique index makes a
  -- second spin today fail. We insert first so the limit holds even if the pool
  -- is empty.
  begin
    insert into public.spin_history (user_id, household_id, spin_date)
    values (v_uid, v_household, v_date);
  exception when unique_violation then
    raise exception 'already spun today';
  end;

  -- Weighted draw from unowned spinnable avatar cosmetics + unowned animals.
  -- -ln(1 - random()) / weight is exponential-sampling: larger weight sorts
  -- earlier, so it is more likely to win (Efraimidis–Spirakis).
  with pool as (
    select 'cosmetic'::text as kind, c.id, c.key, c.name, c.rarity, c.slot, c.weight
    from public.cosmetics c
    where c.is_spinnable and c.target = 'avatar'
      and not exists (
        select 1 from public.user_cosmetics uc
        where uc.user_id = v_uid and uc.cosmetic_id = c.id
      )
    union all
    select 'animal'::text, a.id, a.key, a.name, a.rarity, null::text, a.weight
    from public.animals a
    where a.is_spinnable
      and not exists (
        select 1 from public.user_animals ua
        where ua.user_id = v_uid and ua.animal_id = a.id
      )
  )
  select kind, id, key, name, rarity, slot
    into v_kind, v_id, v_key, v_name, v_rarity, v_slot
  from pool
  where weight > 0
  order by -ln(1 - random()) / weight
  limit 1;

  -- Pool exhausted: the spin is still spent (recorded above); award nothing.
  if v_kind is null then
    return json_build_object('kind', 'none');
  end if;

  if v_kind = 'cosmetic' then
    insert into public.user_cosmetics (user_id, cosmetic_id, source, equipped)
    values (v_uid, v_id, 'spin', false)
    on conflict (user_id, cosmetic_id) do nothing;
    update public.spin_history set awarded_cosmetic_id = v_id
      where user_id = v_uid and spin_date = v_date;
  else
    insert into public.user_animals (user_id, animal_id, source, selected)
    values (v_uid, v_id, 'spin', false)
    on conflict (user_id, animal_id) do nothing;
    update public.spin_history set awarded_animal_id = v_id
      where user_id = v_uid and spin_date = v_date;
  end if;

  return json_build_object(
    'kind',   v_kind,
    'key',    v_key,
    'name',   v_name,
    'rarity', v_rarity,
    'slot',   v_slot
  );
end;
$$;

-- Lock execution to signed-in users (consistent with migrations 02 / 08).
revoke all on function public.grant_starter_animal() from public, anon;
revoke all on function public.daily_spin()          from public, anon;
grant execute on function public.grant_starter_animal() to authenticated;
grant execute on function public.daily_spin()          to authenticated;
