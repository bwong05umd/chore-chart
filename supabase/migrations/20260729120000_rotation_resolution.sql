-- Choart schema — rotation resolution.
--
-- The chores table has always modeled rotation (rotation_order, rotation_index,
-- current_period_start) and its comments promised that "Step 6 resolution
-- advances rotation_index each period" — but that resolution was never written.
-- Until now a rotating chore never moved: current_assignee stayed on whoever was
-- first in the order forever, while the card cheerfully rendered "Next week: X".
--
-- This is that missing step. It is *lazy*: instead of a cron job ticking every
-- household at midnight, the client calls resolve_rotations() when it loads the
-- chart, and any chore whose period has rolled over catches up in one shot.
--
--   new_index = (rotation_index + periods_elapsed) mod length(rotation_order)
--
-- Because the arithmetic is modular over *elapsed periods*, a household that
-- goes quiet for five weeks lands on exactly the same person it would have if
-- the app had been opened every day — no drift, no backfill loop, no cron.
--
-- Completion history is unaffected: chore_completions is keyed by
-- (chore_id, period_start), so past periods keep their own truth regardless of
-- where the pointer is today.
--
-- Scope note: only `rotating` chores are resolved. The chores.sql comments also
-- sketch a per-period reset for `claimable` chores; that is a real behavior
-- change for existing households (a claimed chore would start falling back to
-- Up For Grabs) and is deliberately left out of this migration.

create or replace function public.resolve_rotations(p_household_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.is_household_member(p_household_id) then
    raise exception 'not a household member';
  end if;

  with due as (
    select
      c.id,
      c.rotation_index,
      array_length(c.rotation_order, 1) as len,
      public.period_start_for(c.cadence, current_date) as target,
      case c.cadence
        -- Snap the stored anchor to its Monday before differencing, so a row
        -- with an off-Monday anchor can't truncate to the wrong week count.
        when 'weekly' then
          (public.period_start_for('weekly', current_date)
             - public.period_start_for('weekly', c.current_period_start)) / 7
        else current_date - c.current_period_start
      end as elapsed
    from public.chores c
    where c.household_id = p_household_id
      and c.is_active
      and c.assignment_type = 'rotating'
      and array_length(c.rotation_order, 1) >= 1
      and c.current_period_start < public.period_start_for(c.cadence, current_date)
  )
  update public.chores c
     set rotation_index   = (due.rotation_index + due.elapsed) % due.len,
         -- Postgres arrays are 1-based; the modular index is 0-based.
         current_assignee = c.rotation_order[((due.rotation_index + due.elapsed) % due.len) + 1],
         current_period_start = due.target
    from due
   where c.id = due.id
     -- Re-checked against the live row version, so two clients resolving the
     -- same household at once can't double-advance the pointer.
     and c.current_period_start < due.target;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- `anon` must be named explicitly: Supabase's default privileges grant EXECUTE
-- to it as a role, which `revoke ... from public` does not take back. Matches
-- harden_functions.sql / completion_rpcs.sql.
revoke all on function public.resolve_rotations(uuid) from public, anon;
grant execute on function public.resolve_rotations(uuid) to authenticated;
