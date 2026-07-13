-- Choart schema — 18: rebalance drop weights so tier-level odds are monotonic.
--
-- Drop probability is item_weight / Σweights, so a *tier's* odds equal the sum of
-- its items' weights — which, with flat per-item weights, depended on how many
-- items a tier had. That broke "rarer the further down the line": e.g. 4 rare
-- cosmetics (4×2.5 = 10) outweighed 2 uncommon (2×4 = 8), making rare more likely
-- than uncommon as a tier.
--
-- Fix: give each rarity a fixed weight *budget* that strictly decreases, then set
-- every spinnable item's weight = budget(rarity) / (count of spinnable items in
-- that rarity). The per-tier total then equals the budget regardless of item
-- count, so tier odds are strictly monotonic by construction — and it's robust to
-- whatever is actually in the catalog. The RPC draw (-ln(1-random())/weight) is
-- unchanged; only the stored weights move.

-- Budgets, strictly decreasing: common 60 · uncommon 30 · rare 15 · epic 7.5 ·
-- legendary 3.

-- ---------------------------------------------------------------------------
-- Cosmetics (spinnable avatar items only).
-- ---------------------------------------------------------------------------
with budget(rarity, w) as (
  values ('common'::public.cosmetic_rarity, 60.0),
         ('uncommon'::public.cosmetic_rarity, 30.0),
         ('rare'::public.cosmetic_rarity, 15.0),
         ('epic'::public.cosmetic_rarity, 7.5),
         ('legendary'::public.cosmetic_rarity, 3.0)
),
counts as (
  select rarity, count(*)::numeric as n
  from public.cosmetics
  where is_spinnable and target = 'avatar'
  group by rarity
)
update public.cosmetics c
  set weight = b.w / nullif(ct.n, 0)
  from budget b
  join counts ct on ct.rarity = b.rarity
  where c.rarity = b.rarity and c.is_spinnable and c.target = 'avatar';

-- ---------------------------------------------------------------------------
-- Animals. Common animals are the free welcome-spin pool only (earned spins draw
-- rarity <> 'common'), so their absolute weight doesn't affect earned odds —
-- equal weights just keep each welcome animal equally likely. Non-spinnable
-- starters (dog/cat) are excluded by the is_spinnable filter and stay at 0.
-- ---------------------------------------------------------------------------
with budget(rarity, w) as (
  values ('common'::public.cosmetic_rarity, 60.0),
         ('uncommon'::public.cosmetic_rarity, 30.0),
         ('rare'::public.cosmetic_rarity, 15.0),
         ('epic'::public.cosmetic_rarity, 7.5),
         ('legendary'::public.cosmetic_rarity, 3.0)
),
counts as (
  select rarity, count(*)::numeric as n
  from public.animals
  where is_spinnable
  group by rarity
)
update public.animals a
  set weight = b.w / nullif(ct.n, 0)
  from budget b
  join counts ct on ct.rarity = b.rarity
  where a.rarity = b.rarity and a.is_spinnable;
