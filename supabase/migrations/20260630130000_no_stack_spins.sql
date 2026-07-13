-- Choart schema — 22: the accessory wheel no longer stacks; true 24h cooldown.
--
-- Product change for the ACCESSORY (daily) wheel only: a player may hold at most
-- one unclaimed free spin. If they don't claim it, a newly-due spin is forfeited
-- rather than queued. We drop the calendar-day limit and gate on a real 24h
-- cooldown measured from the player's last claim — there is no counter to
-- accumulate, so missing a day banks nothing; the clock restarts at each claim.
--
-- The ANIMAL wheel is intentionally left unchanged: it still earns one banked
-- spin at each 5-day streak milestone (complete_chore) and those spins DO stack
-- in streaks.animal_spins_available.

-- ---------------------------------------------------------------------------
-- The accessory wheel's daily limiter is retired; the 24h cooldown in
-- accessory_spin replaces it, and a player may now legitimately spin twice in
-- one calendar day (e.g. 9am Mon, then 9am Tue) — so the per-date unique index
-- would wrongly block that. Drop it.
-- ---------------------------------------------------------------------------
alter table public.spin_history
  drop constraint if exists spin_history_user_id_spin_date_key;

-- ---------------------------------------------------------------------------
-- accessory_spin — one free spin per rolling 24 hours, avatar cosmetics only.
-- Replaces the calendar-day limit (spin_history's per-date unique index) with a
-- cooldown measured from the caller's most recent claim. A per-user advisory
-- lock serializes concurrent calls so a double-tap can't clear the check twice.
--   Returns { kind: 'cosmetic', key, name, rarity, slot } on a win,
--           { kind: 'none' } when every cosmetic is already owned.
--   Raises 'spin on cooldown' before 24h have elapsed since the last claim.
-- ---------------------------------------------------------------------------
create or replace function public.accessory_spin()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_household uuid;
  v_last      timestamptz;
  v_spin_id   uuid;
  v_id        uuid;
  v_key       text;
  v_name      text;
  v_rarity    public.cosmetic_rarity;
  v_slot      text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select household_id into v_household
  from public.household_members
  where user_id = v_uid
  order by joined_at asc
  limit 1;
  if v_household is null then raise exception 'no household'; end if;

  -- Serialize per-user so two concurrent calls can't both pass the cooldown.
  perform pg_advisory_xact_lock(hashtext('accessory_spin:' || v_uid::text));

  -- 24h cooldown from the caller's last claim. No counter = nothing to stack.
  select max(spun_at) into v_last
  from public.spin_history
  where user_id = v_uid;

  if v_last is not null and v_last > now() - interval '24 hours' then
    raise exception 'spin on cooldown';
  end if;

  insert into public.spin_history (user_id, household_id)
  values (v_uid, v_household)
  returning id into v_spin_id;

  select c.id, c.key, c.name, c.rarity, c.slot
    into v_id, v_key, v_name, v_rarity, v_slot
  from public.cosmetics c
  where c.is_spinnable and c.target = 'avatar' and c.weight > 0
    and not exists (
      select 1 from public.user_cosmetics uc
      where uc.user_id = v_uid and uc.cosmetic_id = c.id
    )
  order by -ln(1 - random()) / c.weight
  limit 1;

  -- Pool exhausted: the spin is still spent (the cooldown row is recorded above).
  if v_id is null then
    return json_build_object('kind', 'none');
  end if;

  insert into public.user_cosmetics (user_id, cosmetic_id, source, equipped)
  values (v_uid, v_id, 'spin', false)
  on conflict (user_id, cosmetic_id) do nothing;
  update public.spin_history set awarded_cosmetic_id = v_id where id = v_spin_id;

  return json_build_object(
    'kind',   'cosmetic',
    'key',    v_key,
    'name',   v_name,
    'rarity', v_rarity,
    'slot',   v_slot
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- dev_reset_accessory_spin (⚠️ remove before production) — clear the rows that
-- hold the 24h cooldown so the wheel is spinnable again immediately. Updated
-- from "today's rows" to "the last 24h" to match the new cooldown semantics.
-- ---------------------------------------------------------------------------
create or replace function public.dev_reset_accessory_spin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from public.spin_history
  where user_id = auth.uid()
    and spun_at > now() - interval '24 hours';
end;
$$;

-- create-or-replace preserves ACLs, but re-issue for clarity/consistency.
revoke all on function public.accessory_spin()           from public, anon;
revoke all on function public.dev_reset_accessory_spin()  from public, anon;
grant execute on function public.accessory_spin()           to authenticated;
grant execute on function public.dev_reset_accessory_spin() to authenticated;
