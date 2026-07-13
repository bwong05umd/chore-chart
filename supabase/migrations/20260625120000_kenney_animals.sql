-- Choart schema — 17: switch the animal roster to the Kenney "Animal Pack
-- Remastered" round-outline sprites, and split the animal wheel into a free
-- welcome spin + earned milestone spins.
--
-- Roster (key matches the Kenney sprite filename + the client REGISTRY):
--   * common (8)     — the welcome-spin pool: dog, pig, chicken, cow, chick,
--                      monkey, rabbit, horse. A brand-new player spins one of
--                      these for free on first login to a house.
--   * uncommon · rare · epic · legendary (22) — the earned pool: every animal
--                      spin after the first (banked at each 5-day streak) draws
--                      from these, rarest least often.
--
-- The old SVG roster (capybara/cat/fox/bunny/red_panda/…) is retired. Wiping
-- user_animals first is safe pre-production and lets every player re-roll a
-- fresh welcome animal under the new rules.

delete from public.user_animals;
delete from public.animals;

insert into public.animals (key, name, rarity, is_spinnable, weight) values
  -- common — welcome-spin pool (equal weight, so each is equally likely first)
  ('dog',       'Dog',       'common', true, 6),
  ('pig',       'Pig',       'common', true, 6),
  ('chicken',   'Chicken',   'common', true, 6),
  ('cow',       'Cow',       'common', true, 6),
  ('chick',     'Chick',     'common', true, 6),
  ('monkey',    'Monkey',    'common', true, 6),
  ('rabbit',    'Rabbit',    'common', true, 6),
  ('horse',     'Horse',     'common', true, 6),
  -- uncommon
  ('duck',      'Duck',      'uncommon', true, 4),
  ('goat',      'Goat',      'uncommon', true, 4),
  ('frog',      'Frog',      'uncommon', true, 4),
  ('owl',       'Owl',       'uncommon', true, 4),
  ('parrot',    'Parrot',    'uncommon', true, 4),
  ('penguin',   'Penguin',   'uncommon', true, 4),
  ('snake',     'Snake',     'uncommon', true, 4),
  ('zebra',     'Zebra',     'uncommon', true, 4),
  -- rare
  ('bear',      'Bear',      'rare', true, 2.5),
  ('buffalo',   'Buffalo',   'rare', true, 2.5),
  ('giraffe',   'Giraffe',   'rare', true, 2.5),
  ('gorilla',   'Gorilla',   'rare', true, 2.5),
  ('hippo',     'Hippo',     'rare', true, 2.5),
  ('moose',     'Moose',     'rare', true, 2.5),
  -- epic
  ('elephant',  'Elephant',  'epic', true, 1.5),
  ('panda',     'Panda',     'epic', true, 1.5),
  ('sloth',     'Sloth',     'epic', true, 1.5),
  ('walrus',    'Walrus',    'epic', true, 1.5),
  ('rhino',     'Rhino',     'epic', true, 1.5),
  -- legendary
  ('narwhal',   'Narwhal',   'legendary', true, 0.6),
  ('whale',     'Whale',     'legendary', true, 0.6),
  ('crocodile', 'Crocodile', 'legendary', true, 0.6);

-- ---------------------------------------------------------------------------
-- grant_starter_animal — now a no-op. The first animal is earned via the free
-- welcome spin (animal_spin below) instead of being auto-granted, so a new
-- player always starts by spinning. Kept (callers still invoke it) but it no
-- longer seeds anything.
-- ---------------------------------------------------------------------------
create or replace function public.grant_starter_animal()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Intentionally empty: see migration 17. The welcome spin grants the first animal.
  return;
end;
$$;
revoke all on function public.grant_starter_animal() from public, anon;
grant execute on function public.grant_starter_animal() to authenticated;

-- ---------------------------------------------------------------------------
-- animal_spin — two modes, chosen by whether the caller owns any animal yet:
--   * Welcome spin (owns none): FREE, no banked spin spent. Draws from the
--     common pool and auto-selects the won animal as the active avatar.
--   * Earned spin (owns ≥1): spends one banked spin (streaks.animal_spins_
--     available, topped up at each 5-day milestone). Draws from the non-common
--     pool; the won animal lands in the closet unselected.
--   Returns { kind: 'animal', key, name, rarity, slot: null } on a win,
--           { kind: 'none' } when that pool is fully owned.
--   Raises 'no animal spins' on an earned spin with an empty balance.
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
  v_owned     integer;
  v_first     boolean;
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

  select count(*) into v_owned from public.user_animals where user_id = v_uid;
  v_first := (v_owned = 0);

  if v_first then
    -- Free welcome spin — draw a common.
    select a.id, a.key, a.name, a.rarity
      into v_id, v_key, v_name, v_rarity
    from public.animals a
    where a.is_spinnable and a.weight > 0 and a.rarity = 'common'
    order by -ln(1 - random()) / a.weight
    limit 1;

    if v_id is null then
      return json_build_object('kind', 'none');
    end if;

    insert into public.user_animals (user_id, animal_id, source, selected)
    values (v_uid, v_id, 'starter', true)
    on conflict (user_id, animal_id) do nothing;
  else
    -- Earned spin — lock the streak row so the balance check + decrement are
    -- atomic, then draw from the non-common pool.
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
    where a.is_spinnable and a.weight > 0 and a.rarity <> 'common'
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
  end if;

  return json_build_object(
    'kind',   'animal',
    'key',    v_key,
    'name',   v_name,
    'rarity', v_rarity,
    'slot',   null
  );
end;
$$;
revoke all on function public.animal_spin() from public, anon;
grant execute on function public.animal_spin() to authenticated;
