-- Choart schema — 05: the shared house meter and per-user streaks.
--
-- NOTE: this migration creates STORAGE ONLY. The behavior that mutates these
-- tables (meter increment on completion, decay on misses, streak calculation)
-- is deliberately deferred to Step 6 per the build order, and will be added as
-- triggers / scheduled functions then.

create type public.meter_mood as enum ('thriving', 'content', 'wilting');

-- ---------------------------------------------------------------------------
-- house_meter — exactly one shared meter per household.
-- ---------------------------------------------------------------------------
create table public.house_meter (
  household_id  uuid primary key references public.households (id) on delete cascade,
  value         integer not null default 50 check (value between 0 and 100),
  mood          public.meter_mood not null default 'content',
  last_decay_at timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger house_meter_set_updated_at
  before update on public.house_meter
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- streaks — per user, per household. A user in multiple houses has independent
-- streaks. Step 6 logic advances these on completion.
-- ---------------------------------------------------------------------------
create table public.streaks (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  household_id      uuid not null references public.households (id) on delete cascade,
  current_streak    integer not null default 0 check (current_streak >= 0),
  longest_streak    integer not null default 0 check (longest_streak >= 0),
  last_completed_on date,
  updated_at        timestamptz not null default now(),

  unique (user_id, household_id)
);

create index streaks_household_idx on public.streaks (household_id);

create trigger streaks_set_updated_at
  before update on public.streaks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: any member can read the shared meter and the household's streaks. Writes
-- happen server-side (Step 6 triggers / definer functions); no client-write
-- policies are defined here.
-- ---------------------------------------------------------------------------
alter table public.house_meter enable row level security;

create policy "house_meter_select_member"
  on public.house_meter for select to authenticated
  using (public.is_household_member(household_id));

alter table public.streaks enable row level security;

create policy "streaks_select_member"
  on public.streaks for select to authenticated
  using (public.is_household_member(household_id));
