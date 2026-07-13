-- Choart schema — 11: add the 'uncommon' rarity tier.
--
-- Slots between common and rare (green tier). Must live in its own migration:
-- Postgres forbids using a freshly-added enum value in the same transaction
-- that adds it, so the assignments that use it live in migration 12.

alter type public.cosmetic_rarity add value if not exists 'uncommon' before 'rare';
