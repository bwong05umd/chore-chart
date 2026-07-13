import { RARITY, RARITY_ORDER, rarityMeta } from '@/lib/rewards';
import type { CosmeticRarity } from '@/types';

describe('RARITY_ORDER', () => {
  it('lists all five tiers low → high', () => {
    expect(RARITY_ORDER).toEqual(['common', 'uncommon', 'rare', 'epic', 'legendary']);
  });

  it('covers exactly the keys in the RARITY table', () => {
    expect([...RARITY_ORDER].sort()).toEqual(Object.keys(RARITY).sort());
  });
});

describe('rarityMeta', () => {
  it('returns the matching meta for each known rarity', () => {
    RARITY_ORDER.forEach((r) => {
      expect(rarityMeta(r)).toBe(RARITY[r]);
    });
  });

  it('falls back to common for an unknown rarity key', () => {
    // Data could carry a rarity the client build predates; don't crash.
    expect(rarityMeta('mythic' as CosmeticRarity)).toBe(RARITY.common);
  });
});
