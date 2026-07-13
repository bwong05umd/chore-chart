// rewards.ts — reward/rarity metadata shared by the spin wheel, the reward
// reveal, and the avatar closet. Mirrors the single-source-of-truth shape of
// choreIcons.ts: data stores a stable rarity key, the UI maps it here.

import { colors } from '@/lib/theme';
import type { CosmeticRarity } from '@/types';

export type RarityMeta = {
  label: string;
  /** Strong fill — wheel segment, badge text. */
  color: string;
  /** Soft backing — chips, halos. */
  tint: string;
};

// The five rarity tiers follow the familiar game convention — grey → green →
// blue → purple → gold. Green/blue/purple aren't in the warm-paper theme, so
// (like the avatar character palette) the rarity hues are centralized here, the
// one allowed home for game-art colors, tuned to sit on cream backgrounds.
export const RARITY: Record<CosmeticRarity, RarityMeta> = {
  common: { label: 'Common', color: colors.inkSoft, tint: colors.paperSunken },
  uncommon: { label: 'Uncommon', color: '#5E8C4E', tint: '#DCE8D0' },
  rare: { label: 'Rare', color: '#3E6DA8', tint: '#D5E0EF' },
  epic: { label: 'Epic', color: '#7E5AA6', tint: '#E6DCF0' },
  legendary: { label: 'Legendary', color: colors.marigold, tint: colors.marigoldTint },
};

export const RARITY_ORDER: CosmeticRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export function rarityMeta(rarity: CosmeticRarity): RarityMeta {
  return RARITY[rarity] ?? RARITY.common;
}

// The reward a spin returns (shape of the accessory_spin / animal_spin RPC
// JSON result).
export type SpinReward =
  | {
      kind: 'cosmetic' | 'animal';
      key: string;
      name: string;
      rarity: CosmeticRarity;
      slot: string | null;
    }
  | { kind: 'none' };
