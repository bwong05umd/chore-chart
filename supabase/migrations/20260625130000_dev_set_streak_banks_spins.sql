-- Choart schema — 18: dev_set_streak banks milestone spins (test parity).
--
-- ⚠️  REMOVE BEFORE PRODUCTION (part of the dev-only tools, migration 16). ⚠️
--
-- Bug: stepping the streak with the Dev Tools panel (+1 / Set) jumped the
-- countdown to a 5-day milestone but never banked an animal spin, because the
-- original dev_set_streak deliberately left spins untouched. The result: at
-- streak 5 the wheel was un-spinnable AND showed "5 more days" (the countdown is
-- currentStreak % 5, which wraps to a full period at a milestone), so testing
-- never matched the real complete_chore flow that grants a spin at each
-- milestone.
--
-- Fix: mirror complete_chore — when the streak climbs across one or more new
-- 5-day milestones, bank one spin per milestone crossed. Stepping 4 → 5 banks 1;
-- jumping 0 → 10 banks 2; stepping back down (5 → 4) banks nothing and never
-- removes already-earned spins. floor(new/5) - floor(old/5) is exactly the count
-- of milestones newly crossed.

create or replace function public.dev_set_streak(p_streak integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid := public.dev_household();
  v_val       integer := greatest(0, p_streak);
  v_old       integer;
  v_earned    integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if v_household is null then raise exception 'no household'; end if;

  -- Prior streak (0 if the caller has no streak row yet) to detect crossings.
  select current_streak into v_old
  from public.streaks
  where user_id = auth.uid() and household_id = v_household;
  v_old := coalesce(v_old, 0);

  insert into public.streaks (user_id, household_id, current_streak, longest_streak, last_completed_on)
  values (auth.uid(), v_household, v_val, v_val, current_date)
  on conflict (user_id, household_id) do update
    set current_streak    = v_val,
        longest_streak    = greatest(public.streaks.longest_streak, v_val),
        last_completed_on = current_date,
        updated_at        = now();

  -- One banked spin per new 5-day milestone crossed (never negative).
  v_earned := greatest(0, (v_val / 5) - (v_old / 5));
  if v_earned > 0 then
    update public.streaks
      set animal_spins_available = animal_spins_available + v_earned,
          updated_at = now()
    where user_id = auth.uid() and household_id = v_household;
  end if;

  return v_val;
end;
$$;
