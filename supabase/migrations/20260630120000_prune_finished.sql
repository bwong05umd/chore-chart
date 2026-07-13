-- Choart — Finished log retention.
--
-- The Finished tab is a read over chore_completions (a household-shared log,
-- visible to every member via RLS). Left alone it grows without bound. Product
-- decision: keep the last 14 days of finished chores, delete older ones.
--
-- Safe to delete old rows because nothing is recomputed from this log:
--   * streaks live in public.streaks (current/longest/last_completed_on),
--     advanced incrementally at completion time;
--   * the house meter is a live value, not a replay of history.
-- The only per-period read is the Chart's "done this period?" check, which scans
-- at most the current period. Cadences are only 'daily' and 'weekly' (longest
-- period = 7 days), so a 14-day window never deletes a current-period row — a
-- pruned chore can't be silently re-completed and double-credited.
--
-- Attribution (completed_by) is preserved for everything inside the window; once
-- pruned it is gone entirely — no permanent tally is kept (by design).

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- prune_old_completions — delete completions older than the retention window.
-- Returns the number of rows removed (handy for manual runs / logs). Locked to
-- the cron runner: no client role may call it.
-- ---------------------------------------------------------------------------
create or replace function public.prune_old_completions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.chore_completions
    where completed_at < now() - interval '14 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.prune_old_completions() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schedule: run daily at 04:00 UTC. cron.schedule() with a job name is an
-- upsert, so re-applying this migration just refreshes the existing job.
-- ---------------------------------------------------------------------------
select cron.schedule(
  'prune-old-completions',
  '0 4 * * *',
  $$select public.prune_old_completions();$$
);
