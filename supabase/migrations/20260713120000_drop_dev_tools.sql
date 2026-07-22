-- Choart schema — 26: remove the dev-only cheat RPCs before release.
--
-- Migrations 16 (20260624150000_dev_tools) and 18 (20260625130000_dev_set_
-- streak_banks_spins) added SECURITY DEFINER helpers to exercise the reward/
-- streak loop without waiting on real time. They deliberately bypass the real
-- server-side limits (24h accessory cooldown; animal spins earned only at 5-day
-- streak milestones) and were GRANTed to `authenticated` for the __DEV__ panel.
--
-- Security issue: the client only hid the panel behind __DEV__, but the grant is
-- server-side. Any authenticated user could call these directly (e.g. via
-- PostgREST) to mint animal spins for free — the same currency sold as the IAP
-- `choart_spins_5` — reset the accessory cooldown, or set an arbitrary streak.
--
-- These have no production callers. Drop them (and the private dev_household
-- resolver) entirely. Idempotent: safe to re-run.

drop function if exists public.dev_reset_accessory_spin();
drop function if exists public.dev_grant_animal_spins(integer);
drop function if exists public.dev_set_streak(integer);
drop function if exists public.dev_reset_rewards();
drop function if exists public.dev_household();
