-- Choart schema — 14: both the dog and the cat are free default avatars.
--
-- The cat leaves the spin pool (everyone owns it) and joins the dog as a granted
-- starter. New players get both (dog selected); existing players are backfilled.

-- Cat is now a free default, not a spin unlock.
update public.animals set is_spinnable = false, weight = 0 where key = 'cat';

-- Backfill: every existing player owns both the dog and the cat.
insert into public.user_animals (user_id, animal_id, source, selected)
select u.user_id, d.id, 'starter', false
from (select distinct user_id from public.user_animals) u
cross join (select id from public.animals where key = 'dog') d
where not exists (
  select 1 from public.user_animals ua where ua.user_id = u.user_id and ua.animal_id = d.id
);

insert into public.user_animals (user_id, animal_id, source, selected)
select u.user_id, c.id, 'starter', false
from (select distinct user_id from public.user_animals) u
cross join (select id from public.animals where key = 'cat') c
where not exists (
  select 1 from public.user_animals ua where ua.user_id = u.user_id and ua.animal_id = c.id
);

-- New players start owning both, with the dog selected as the active avatar.
create or replace function public.grant_starter_animal()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_dog uuid;
  v_cat uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  if exists (select 1 from public.user_animals where user_id = v_uid) then
    return;
  end if;

  select id into v_dog from public.animals where key = 'dog';
  select id into v_cat from public.animals where key = 'cat';

  insert into public.user_animals (user_id, animal_id, source, selected)
  values (v_uid, v_dog, 'starter', true)
  on conflict do nothing;
  if v_cat is not null then
    insert into public.user_animals (user_id, animal_id, source, selected)
    values (v_uid, v_cat, 'starter', false)
    on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.grant_starter_animal() from public, anon;
grant execute on function public.grant_starter_animal() to authenticated;
