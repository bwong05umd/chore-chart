// palette.ts — shared art tokens for the avatar cosmetic layers.
//
// The animal bases are now Kenney sprites (see animals.tsx), so the old
// per-animal color palette is gone. Cosmetics (cosmetics.tsx) still draw as SVG
// and reuse the theme ink/cream so the art reads as part of the system
// (DESIGN.md §2 — the one allowed home for character-art colors).

import { colors } from '@/lib/theme';

/** Shared ink for outlines + eyes — ties the art back to the theme. */
export const INK = colors.ink;
/** Eye/face highlight — the theme's paper-raised cream. */
export const LIGHT = colors.paperRaised;
