-- Choart schema — 12: rarity tiers for animals & cosmetics, the dog as the free
-- starter, a refreshed hat lineup + ski mask, and retiring the outfit slot.
--
-- Tier scale (rarest last): common · uncommon · rare · epic · legendary.
-- Drop weights fall with rarity. The free starter (dog) is not in the pool.

-- ---------------------------------------------------------------------------
-- Animals
-- ---------------------------------------------------------------------------
update public.animals set rarity = 'common',    is_spinnable = false, weight = 0   where key = 'dog';
update public.animals set rarity = 'common',    is_spinnable = true,  weight = 6   where key = 'cat';
update public.animals set rarity = 'uncommon',  is_spinnable = true,  weight = 4   where key in ('bunny', 'fox', 'bear');
update public.animals set rarity = 'rare',      is_spinnable = true,  weight = 2.5 where key in ('penguin', 'sloth');
update public.animals set rarity = 'epic',      is_spinnable = true,  weight = 1.5 where key in ('panda', 'red_panda');
update public.animals set rarity = 'legendary', is_spinnable = true,  weight = 0.6 where key = 'capybara';

-- The free starter is now the Dog (capybara is a legendary spin unlock).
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

  select id into v_animal from public.animals where key = 'dog';
  if v_animal is null then return; end if;

  insert into public.user_animals (user_id, animal_id, source, selected)
  values (v_uid, v_animal, 'starter', true)
  on conflict (user_id, animal_id) do nothing;
end;
$$;
revoke all on function public.grant_starter_animal() from public, anon;
grant execute on function public.grant_starter_animal() to authenticated;

-- ---------------------------------------------------------------------------
-- Cosmetics — rarity pass + the new hat lineup, ski mask, and outfit removal.
-- ---------------------------------------------------------------------------
-- Replace the party hat with a skull cap (snug brimless cap).
update public.cosmetics
  set key = 'hat_skullcap', name = 'Skull Cap', rarity = 'uncommon', is_spinnable = true, weight = 4
  where key = 'hat_party';

update public.cosmetics set rarity = 'common',    weight = 6   where key in ('hat_beanie', 'hat_cap', 'face_glasses');
update public.cosmetics set rarity = 'uncommon',  weight = 4   where key = 'accessory_bowtie';
update public.cosmetics set rarity = 'rare',      weight = 2.5 where key in ('face_shades', 'accessory_scarf', 'bg_garden');
update public.cosmetics set rarity = 'legendary', weight = 0.6 where key in ('hat_crown', 'accessory_chain');

-- Outfits are retired entirely — never awarded again.
update public.cosmetics set is_spinnable = false where target = 'avatar' and slot = 'outfit';

insert into public.cosmetics (key, name, target, slot, rarity, is_spinnable, weight) values
  ('hat_tophat',        'Top Hat',       'avatar', 'hat',       'rare', true, 2.5),
  ('hat_propeller',     'Propeller Cap', 'avatar', 'hat',       'epic', true, 1.5),
  ('accessory_skimask', 'Ski Mask',      'avatar', 'accessory', 'epic', true, 1.5)
on conflict (key) do nothing;
