-- Choart schema — 13: migrate legacy starters to the dog, and harden the grant.
--
-- Before migration 12 the free starter was the capybara (now a legendary spin
-- unlock). Re-point any existing capybara starter to the dog so every player's
-- default avatar is the dog, and guard the grant so it only seeds brand-new
-- users (no second selected starter for existing players).

update public.user_animals ua
  set animal_id = (select id from public.animals where key = 'dog')
  where source = 'starter'
    and animal_id = (select id from public.animals where key = 'capybara')
    and not exists (
      select 1 from public.user_animals u2
      where u2.user_id = ua.user_id
        and u2.animal_id = (select id from public.animals where key = 'dog')
    );

create or replace function public.grant_starter_animal()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_animal uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  -- Only seed a starter for a brand-new player with no animals yet.
  if exists (select 1 from public.user_animals where user_id = v_uid) then
    return;
  end if;

  select id into v_animal from public.animals where key = 'dog';
  if v_animal is null then return; end if;

  insert into public.user_animals (user_id, animal_id, source, selected)
  values (v_uid, v_animal, 'starter', true);
end;
$$;
revoke all on function public.grant_starter_animal() from public, anon;
grant execute on function public.grant_starter_animal() to authenticated;
