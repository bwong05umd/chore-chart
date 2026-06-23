-- Choart schema — 06: cosmetics catalog, ownership, and the spin wheel.
--
-- Cosmetics are purely cosmetic for MVP. `weight` / `source` keep the door open
-- for real-reward logic later without a schema change. A won cosmetic routes by
-- its target: avatar -> user_cosmetics, house -> house_cosmetics.

create type public.cosmetic_target as enum ('avatar', 'house');
create type public.cosmetic_rarity as enum ('common', 'rare', 'epic', 'legendary');
create type public.cosmetic_source as enum ('spin', 'starter');

-- ---------------------------------------------------------------------------
-- cosmetics — global catalog.
-- slot is free text (extensible). Starter slots:
--   avatar: 'hat' | 'face' | 'outfit' | 'background'
--   house : 'skin' | 'flooring' | 'decoration'
-- Equipping replaces whatever shares the same slot.
-- ---------------------------------------------------------------------------
create table public.cosmetics (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique,           -- stable code, e.g. 'hat_party'
  name        text not null,
  target      public.cosmetic_target not null,
  slot        text not null,
  rarity      public.cosmetic_rarity not null default 'common',
  asset_ref   text,                           -- image / lottie key
  is_spinnable boolean not null default true, -- in the wheel pool
  weight      numeric not null default 1 check (weight >= 0), -- drop weight
  created_at  timestamptz not null default now()
);

create index cosmetics_target_slot_idx on public.cosmetics (target, slot);
create index cosmetics_spin_pool_idx   on public.cosmetics (is_spinnable) where is_spinnable;

-- ---------------------------------------------------------------------------
-- user_cosmetics — owned/equipped on a personal avatar.
-- ---------------------------------------------------------------------------
create table public.user_cosmetics (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  cosmetic_id uuid not null references public.cosmetics (id) on delete cascade,
  source      public.cosmetic_source not null default 'spin',
  equipped    boolean not null default false,
  acquired_at timestamptz not null default now(),
  unique (user_id, cosmetic_id)
);

create index user_cosmetics_user_idx on public.user_cosmetics (user_id);

-- ---------------------------------------------------------------------------
-- house_cosmetics — owned/equipped on the shared house.
-- ---------------------------------------------------------------------------
create table public.house_cosmetics (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  cosmetic_id  uuid not null references public.cosmetics (id) on delete cascade,
  acquired_by  uuid references public.profiles (id) on delete set null,
  equipped     boolean not null default false,
  acquired_at  timestamptz not null default now(),
  unique (household_id, cosmetic_id)
);

create index house_cosmetics_household_idx on public.house_cosmetics (household_id);

-- ---------------------------------------------------------------------------
-- spin_history — daily-limit enforcement. The (user_id, spin_date) unique
-- constraint makes "one free spin per day" a hard DB invariant.
-- ---------------------------------------------------------------------------
create table public.spin_history (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  household_id        uuid not null references public.households (id) on delete cascade,
  spin_date           date not null default current_date,
  spun_at             timestamptz not null default now(),
  awarded_cosmetic_id uuid references public.cosmetics (id) on delete set null,
  unique (user_id, spin_date)
);

create index spin_history_user_idx on public.spin_history (user_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
-- Catalog: readable by all authenticated users.
alter table public.cosmetics enable row level security;
create policy "cosmetics_select_authenticated"
  on public.cosmetics for select to authenticated using (true);

-- user_cosmetics: a user manages only their own (equip toggles). Awards land
-- via the Step 6 spin RPC (definer); a self-insert policy is allowed for now.
alter table public.user_cosmetics enable row level security;
create policy "user_cosmetics_select_own"
  on public.user_cosmetics for select to authenticated
  using (user_id = auth.uid());
create policy "user_cosmetics_insert_own"
  on public.user_cosmetics for insert to authenticated
  with check (user_id = auth.uid());
create policy "user_cosmetics_update_own"
  on public.user_cosmetics for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- house_cosmetics: any member can view and equip the shared house's cosmetics.
alter table public.house_cosmetics enable row level security;
create policy "house_cosmetics_select_member"
  on public.house_cosmetics for select to authenticated
  using (public.is_household_member(household_id));
create policy "house_cosmetics_insert_member"
  on public.house_cosmetics for insert to authenticated
  with check (public.is_household_member(household_id));
create policy "house_cosmetics_update_member"
  on public.house_cosmetics for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- spin_history: a user reads/creates only their own spins.
alter table public.spin_history enable row level security;
create policy "spin_history_select_own"
  on public.spin_history for select to authenticated
  using (user_id = auth.uid());
create policy "spin_history_insert_own"
  on public.spin_history for insert to authenticated
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Seed — a small starter catalog so the avatar / house / shop screens render.
-- ---------------------------------------------------------------------------
insert into public.cosmetics (key, name, target, slot, rarity, is_spinnable, weight) values
  -- Avatar
  ('hat_none',        'Bare Head',        'avatar', 'hat',        'common',    false, 0),
  ('hat_beanie',      'Cozy Beanie',      'avatar', 'hat',        'common',    true,  6),
  ('hat_party',       'Party Hat',        'avatar', 'hat',        'rare',      true,  3),
  ('hat_crown',       'Paper Crown',      'avatar', 'hat',        'epic',      true,  1.5),
  ('face_smile',      'Classic Smile',    'avatar', 'face',       'common',    false, 0),
  ('face_shades',     'Cool Shades',      'avatar', 'face',       'rare',      true,  3),
  ('outfit_tee',      'Plain Tee',        'avatar', 'outfit',     'common',    false, 0),
  ('outfit_overalls', 'Chore Overalls',   'avatar', 'outfit',     'rare',      true,  3),
  ('bg_cream',        'Cream Wall',       'avatar', 'background', 'common',    false, 0),
  ('bg_garden',       'Garden View',      'avatar', 'background', 'epic',      true,  1.5),
  -- House
  ('skin_classic',    'Classic Cottage',  'house',  'skin',       'common',    false, 0),
  ('skin_loft',       'City Loft',        'house',  'skin',       'rare',      true,  3),
  ('floor_oak',       'Oak Floors',       'house',  'flooring',   'common',    true,  6),
  ('deco_plant',      'Potted Fern',      'house',  'decoration', 'common',    true,  6),
  ('deco_string',     'String Lights',    'house',  'decoration', 'rare',      true,  3),
  ('deco_banner',     'Gold Banner',      'house',  'decoration', 'legendary', true,  0.5);
