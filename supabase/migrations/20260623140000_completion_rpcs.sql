-- Choart schema — 08: completion RPCs.
--
-- complete_chore / uncomplete_chore are the safe write path for the core loop:
-- they log a completion for the chore's current cadence period, bump (or ease)
-- the shared house meter, and advance the completer's streak — all server-side
-- so the meter (which has no client-write policy) stays authoritative.

-- Period anchor for a cadence: weekly snaps to the Monday of the week.
create or replace function public.period_start_for(
  p_cadence public.cadence_type,
  p_day date default current_date
)
returns date
language sql
immutable
set search_path = public
as $$
  select case
    when p_cadence = 'weekly' then date_trunc('week', p_day)::date
    else p_day
  end;
$$;

create or replace function public.complete_chore(p_chore_id uuid)
returns public.house_meter
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chore  public.chores;
  v_period date;
  v_meter  public.house_meter;
  v_today  date := current_date;
  v_next   integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into v_chore from public.chores where id = p_chore_id;
  if v_chore.id is null then raise exception 'chore not found'; end if;
  if not public.is_household_member(v_chore.household_id) then
    raise exception 'not a household member';
  end if;

  v_period := public.period_start_for(v_chore.cadence, v_today);

  insert into public.chore_completions (chore_id, household_id, completed_by, period_start)
  values (p_chore_id, v_chore.household_id, auth.uid(), v_period)
  on conflict (chore_id, period_start) do nothing;

  -- Already completed this period → no double counting; return current meter.
  if not found then
    select * into v_meter from public.house_meter
      where household_id = v_chore.household_id;
    return v_meter;
  end if;

  update public.house_meter
    set value = least(100, value + 4),
        mood = case
          when least(100, value + 4) >= 66 then 'thriving'::public.meter_mood
          when least(100, value + 4) >= 33 then 'content'::public.meter_mood
          else 'wilting'::public.meter_mood
        end,
        updated_at = now()
  where household_id = v_chore.household_id
  returning * into v_meter;

  -- Advance the completer's streak (once per day).
  insert into public.streaks (user_id, household_id, current_streak, longest_streak, last_completed_on)
  values (auth.uid(), v_chore.household_id, 1, 1, v_today)
  on conflict (user_id, household_id) do update
    set current_streak = case
          when public.streaks.last_completed_on = v_today then public.streaks.current_streak
          when public.streaks.last_completed_on = v_today - 1 then public.streaks.current_streak + 1
          else 1
        end,
        last_completed_on = v_today,
        updated_at = now();

  update public.streaks
    set longest_streak = greatest(longest_streak, current_streak)
  where user_id = auth.uid() and household_id = v_chore.household_id;

  return v_meter;
end;
$$;

create or replace function public.uncomplete_chore(p_chore_id uuid)
returns public.house_meter
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chore   public.chores;
  v_period  date;
  v_meter   public.house_meter;
  v_deleted integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into v_chore from public.chores where id = p_chore_id;
  if v_chore.id is null then raise exception 'chore not found'; end if;
  if not public.is_household_member(v_chore.household_id) then
    raise exception 'not a household member';
  end if;

  v_period := public.period_start_for(v_chore.cadence, current_date);

  delete from public.chore_completions
    where chore_id = p_chore_id
      and period_start = v_period
      and completed_by = auth.uid();
  get diagnostics v_deleted = row_count;

  if v_deleted = 0 then
    select * into v_meter from public.house_meter
      where household_id = v_chore.household_id;
    return v_meter;
  end if;

  update public.house_meter
    set value = greatest(0, value - 4),
        mood = case
          when greatest(0, value - 4) >= 66 then 'thriving'::public.meter_mood
          when greatest(0, value - 4) >= 33 then 'content'::public.meter_mood
          else 'wilting'::public.meter_mood
        end,
        updated_at = now()
  where household_id = v_chore.household_id
  returning * into v_meter;

  return v_meter;
end;
$$;

-- Lock down execution to signed-in users (consistent with migration 07).
revoke all on function public.period_start_for(public.cadence_type, date) from public, anon, authenticated;
revoke all on function public.complete_chore(uuid)   from public, anon;
revoke all on function public.uncomplete_chore(uuid) from public, anon;
grant execute on function public.complete_chore(uuid)   to authenticated;
grant execute on function public.uncomplete_chore(uuid) to authenticated;
