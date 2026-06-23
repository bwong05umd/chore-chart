-- Choart schema — 04: chore completions (the log).
--
-- One row each time a chore is marked done for a given cadence period. The
-- (chore_id, period_start) unique constraint makes "done" idempotent per
-- day/week; undo (peeling the sticker) deletes the row. completed_by attributes
-- the completion regardless of assignment type, so a claimed chore credits the
-- claimer's streak automatically.

create table public.chore_completions (
  id           uuid primary key default gen_random_uuid(),
  chore_id     uuid not null references public.chores (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  completed_by uuid not null references public.profiles (id) on delete cascade,
  period_start date not null,
  completed_at timestamptz not null default now(),

  unique (chore_id, period_start)
);

create index chore_completions_household_idx on public.chore_completions (household_id);
create index chore_completions_chore_idx     on public.chore_completions (chore_id);
create index chore_completions_user_idx      on public.chore_completions (completed_by);
create index chore_completions_period_idx    on public.chore_completions (period_start);

-- ---------------------------------------------------------------------------
-- RLS: any household member can see the household's completion log; a member
-- may only log/undo a completion as themselves.
-- ---------------------------------------------------------------------------
alter table public.chore_completions enable row level security;

create policy "completions_select_member"
  on public.chore_completions for select to authenticated
  using (public.is_household_member(household_id));

create policy "completions_insert_self"
  on public.chore_completions for insert to authenticated
  with check (
    public.is_household_member(household_id)
    and completed_by = auth.uid()
  );

create policy "completions_delete_self"
  on public.chore_completions for delete to authenticated
  using (completed_by = auth.uid());
