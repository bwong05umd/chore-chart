-- Choart schema — 03: chores.
--
-- A chore belongs to a household and carries TWO independent settings fixed at
-- creation: cadence (daily|weekly) and assignment_type (fixed|rotating|claimable).
-- All three assignment types are modeled from the start.

create type public.cadence_type     as enum ('daily', 'weekly');
create type public.assignment_type  as enum ('fixed', 'rotating', 'claimable');

create table public.chores (
  id                   uuid primary key default gen_random_uuid(),
  household_id         uuid not null references public.households (id) on delete cascade,
  title                text not null check (char_length(title) between 1 and 120),
  icon                 text,                       -- key into the app icon set
  cadence              public.cadence_type    not null,
  assignment_type      public.assignment_type not null,

  -- Current owner. FIXED: the assigned person. ROTATING: rotation_order at
  -- rotation_index. CLAIMABLE: the claimer, or NULL = open / Up For Grabs.
  current_assignee     uuid references public.profiles (id) on delete set null,

  -- ROTATING only: ordered list of member ids and the pointer into it for the
  -- current period. Step 6 resolution advances rotation_index each period.
  rotation_order       uuid[] not null default '{}',
  rotation_index       integer not null default 0 check (rotation_index >= 0),

  -- Anchor date of the active cadence period. Step 6 resolution rolls this
  -- forward, resetting claims and stepping rotation. Unclaimed claimable chores
  -- simply keep current_assignee = NULL across resets (roll over, stay open).
  current_period_start date not null default current_date,

  is_active            boolean not null default true,
  created_by           uuid references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  -- A rotating chore must have a rotation list; others must not.
  constraint chores_rotation_shape check (
    (assignment_type = 'rotating' and array_length(rotation_order, 1) >= 1)
    or (assignment_type <> 'rotating')
  )
);

create index chores_household_idx        on public.chores (household_id);
create index chores_current_assignee_idx on public.chores (current_assignee);
create index chores_open_claimable_idx   on public.chores (household_id)
  where assignment_type = 'claimable' and current_assignee is null;

create trigger chores_set_updated_at
  before update on public.chores
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: any member of the household may read and manage that household's chores.
-- (Owner-only admin controls can be tightened later; MVP is shared.)
-- ---------------------------------------------------------------------------
alter table public.chores enable row level security;

create policy "chores_select_member"
  on public.chores for select to authenticated
  using (public.is_household_member(household_id));

create policy "chores_insert_member"
  on public.chores for insert to authenticated
  with check (public.is_household_member(household_id) and created_by = auth.uid());

create policy "chores_update_member"
  on public.chores for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "chores_delete_member"
  on public.chores for delete to authenticated
  using (public.is_household_member(household_id));
