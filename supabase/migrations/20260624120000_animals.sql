-- Choart schema — 09: animal avatars.
--
-- Animals are the base layer of a personal avatar; cosmetics (migration 06) are
-- worn on top. Animals are kept first-class (not folded into `cosmetics`) so the
-- set can grow freely and so the spin pool can award "a new animal" distinctly
-- from "a new cosmetic". Each animal is drawn client-side as an SVG keyed by
-- `key`, so there is no asset column — the catalog is pure metadata.

-- ---------------------------------------------------------------------------
-- animals — global catalog. `weight` / `is_spinnable` drive the spin pool
-- exactly like `cosmetics`. Rarity reuses public.cosmetic_rarity (migration 06).
-- ---------------------------------------------------------------------------
create table public.animals (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique,            -- stable code, e.g. 'capybara'
  name         text not null,
  rarity       public.cosmetic_rarity not null default 'common',
  is_spinnable boolean not null default true,   -- in the wheel pool
  weight       numeric not null default 1 check (weight >= 0),
  created_at   timestamptz not null default now()
);

create index animals_spin_pool_idx on public.animals (is_spinnable) where is_spinnable;

-- ---------------------------------------------------------------------------
-- user_animals — animals a user owns; `selected` marks the active avatar base
-- (exactly one true per user, enforced in the app like user_cosmetics.equipped).
-- ---------------------------------------------------------------------------
create table public.user_animals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  animal_id   uuid not null references public.animals (id) on delete cascade,
  source      public.cosmetic_source not null default 'spin',
  selected    boolean not null default false,
  acquired_at timestamptz not null default now(),
  unique (user_id, animal_id)
);

create index user_animals_user_idx on public.user_animals (user_id);

-- spin_history can now award an animal as well as a cosmetic.
alter table public.spin_history
  add column awarded_animal_id uuid references public.animals (id) on delete set null;

-- ---------------------------------------------------------------------------
-- RLS — mirror the cosmetics policies (migration 06).
-- ---------------------------------------------------------------------------
alter table public.animals enable row level security;
create policy "animals_select_authenticated"
  on public.animals for select to authenticated using (true);

alter table public.user_animals enable row level security;
create policy "user_animals_select_own"
  on public.user_animals for select to authenticated
  using (user_id = auth.uid());
create policy "user_animals_insert_own"
  on public.user_animals for insert to authenticated
  with check (user_id = auth.uid());
create policy "user_animals_update_own"
  on public.user_animals for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Seed — 10 starter animals. Capybara is the free starter (granted on first
-- visit, see migration 10), so it is not in the spin pool. The rest are spin
-- unlocks, weighted by rarity (commons drop most, legendaries least).
-- ---------------------------------------------------------------------------
insert into public.animals (key, name, rarity, is_spinnable, weight) values
  ('capybara',  'Capybara',  'common',    false, 0),
  ('cat',       'Cat',       'common',    true,  6),
  ('dog',       'Dog',       'common',    true,  6),
  ('bunny',     'Bunny',     'common',    true,  6),
  ('fox',       'Fox',       'rare',      true,  3),
  ('bear',      'Bear',      'rare',      true,  3),
  ('penguin',   'Penguin',   'rare',      true,  3),
  ('panda',     'Panda',     'epic',      true,  1.5),
  ('red_panda', 'Red Panda', 'epic',      true,  1.5),
  ('sloth',     'Sloth',     'legendary', true,  0.5);

-- ---------------------------------------------------------------------------
-- Catalog extension — a few more avatar cosmetics so the closet has variety
-- across every slot (hat / face / outfit / accessory). Mirrors the seed shape
-- in migration 06. The new 'accessory' slot is free text (slots are extensible).
-- ---------------------------------------------------------------------------
insert into public.cosmetics (key, name, target, slot, rarity, is_spinnable, weight) values
  ('hat_cap',          'Ball Cap',     'avatar', 'hat',       'common',    true, 6),
  ('face_glasses',     'Round Specs',  'avatar', 'face',      'common',    true, 6),
  ('accessory_none',   'No Accessory', 'avatar', 'accessory', 'common',    false, 0),
  ('accessory_bowtie', 'Dapper Bowtie','avatar', 'accessory', 'rare',      true, 3),
  ('accessory_scarf',  'Knit Scarf',   'avatar', 'accessory', 'rare',      true, 3),
  ('accessory_chain',  'Gold Chain',   'avatar', 'accessory', 'legendary', true, 0.5);
