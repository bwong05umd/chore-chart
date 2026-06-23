-- Choart schema — 07: function hardening (addresses Supabase security advisors).
--
--  * Pin search_path on functions that lacked it (lint 0011).
--  * Revoke EXECUTE from anon/public on SECURITY DEFINER functions that should
--    not be open RPC endpoints (lints 0028/0029). Trigger-only functions are
--    locked down entirely; RLS helpers and the create/join RPCs keep EXECUTE
--    for `authenticated` only.

-- Pin search_path on the two flagged functions.
alter function public.set_updated_at() set search_path = public;
alter function public.gen_join_code() set search_path = public;

-- Trigger-only functions: not meant to be called via the REST RPC surface.
revoke all on function public.set_updated_at()   from public, anon, authenticated;
revoke all on function public.handle_new_user()  from public, anon, authenticated;
revoke all on function public.gen_join_code()    from public, anon, authenticated;

-- RLS helpers: needed by `authenticated` (RLS evaluates them as the caller),
-- but never by anon.
revoke all on function public.is_household_member(uuid) from public, anon;
revoke all on function public.is_household_owner(uuid)  from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_owner(uuid)  to authenticated;

-- Create/join RPCs: signed-in users only (they already reject anon internally,
-- but lock the surface anyway).
revoke all on function public.create_household(text)        from public, anon;
revoke all on function public.join_household_by_code(text)  from public, anon;
grant execute on function public.create_household(text)       to authenticated;
grant execute on function public.join_household_by_code(text) to authenticated;
