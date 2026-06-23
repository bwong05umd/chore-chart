-- Choart schema — 02: households, membership, and the membership helpers that
-- form the RLS spine for every household-scoped table.

create type public.member_role as enum ('owner', 'member');

-- ---------------------------------------------------------------------------
-- Join code generator — short, unambiguous, collision-checked.
-- ---------------------------------------------------------------------------
create or replace function public.gen_join_code()
returns text
language plpgsql
as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I/L ambiguity
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, floor(random() * length(alphabet))::int + 1, 1);
    end loop;
    exit when not exists (select 1 from public.households where join_code = code);
  end loop;
  return code;
end;
$$;

-- ---------------------------------------------------------------------------
-- households + household_members
-- ---------------------------------------------------------------------------
create table public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  join_code  text not null unique default public.gen_join_code(),
  created_by uuid not null references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger households_set_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

create table public.household_members (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         public.member_role not null default 'member',
  joined_at    timestamptz not null default now(),
  unique (household_id, user_id)
);

create index household_members_household_idx on public.household_members (household_id);
create index household_members_user_idx      on public.household_members (user_id);

-- ---------------------------------------------------------------------------
-- Membership helpers (SECURITY DEFINER so policies can call them without
-- recursive RLS on household_members).
-- ---------------------------------------------------------------------------
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

create or replace function public.is_household_owner(hid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid() and role = 'owner'
  );
$$;

-- ---------------------------------------------------------------------------
-- Safe write paths for create/join. Membership is only ever created through
-- these SECURITY DEFINER RPCs, so we don't expose a direct INSERT policy that
-- would allow role escalation.
-- ---------------------------------------------------------------------------
create or replace function public.create_household(p_name text)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  v_house public.households;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into public.households (name, created_by)
  values (p_name, auth.uid())
  returning * into v_house;

  insert into public.household_members (household_id, user_id, role)
  values (v_house.id, auth.uid(), 'owner');

  -- Every house starts with a meter at a neutral-content value.
  insert into public.house_meter (household_id, value)
  values (v_house.id, 50);

  return v_house;
end;
$$;

create or replace function public.join_household_by_code(p_code text)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  v_house public.households;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into v_house
  from public.households
  where join_code = upper(trim(p_code));

  if v_house.id is null then
    raise exception 'invalid join code';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (v_house.id, auth.uid(), 'member')
  on conflict (household_id, user_id) do nothing;

  return v_house;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.households enable row level security;

create policy "households_select_member"
  on public.households for select to authenticated
  using (public.is_household_member(id));

create policy "households_update_owner"
  on public.households for update to authenticated
  using (public.is_household_owner(id))
  with check (public.is_household_owner(id));

create policy "households_delete_owner"
  on public.households for delete to authenticated
  using (public.is_household_owner(id));

alter table public.household_members enable row level security;

create policy "members_select_same_household"
  on public.household_members for select to authenticated
  using (public.is_household_member(household_id));

-- A user may remove only their own membership (leave a house). Owners managing
-- others and invites are handled later; creation goes through the RPCs above.
create policy "members_delete_self"
  on public.household_members for delete to authenticated
  using (user_id = auth.uid());
