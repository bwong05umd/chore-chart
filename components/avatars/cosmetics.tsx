// cosmetics.tsx — wearable layers drawn over the animal base, on the same
// 100×100 viewBox. Anchors (see animals.tsx): hats sit on a brim line ~y32,
// glasses on the eye line ~y52, accessories at the neck ~y86, outfits at the
// bottom shoulders, backgrounds fill the whole canvas behind everything.
//
// Keyed by the cosmetic `key` from the catalog. Adding a cosmetic = one entry
// here + one row in the `cosmetics` table (target 'avatar').

import { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { colors } from '@/lib/theme';
import { INK, LIGHT } from './palette';

// Craft materials the theme doesn't name (felt, charcoal, gold). Centralized
// here so cosmetic art stays in one place, like the animal palette.
const MAT = {
  knit: colors.pine,
  knitCuff: colors.pineDeep,
  felt: colors.clay,
  feltDeep: colors.clayDeep,
  gold: colors.marigold,
  goldDeep: '#B97F1E',
  black: colors.ink,
  blackTop: '#3A352C',
  charcoal: '#3D3A36',
  ski: '#3B434C',
  hole: LIGHT,
  mouth: '#5B4A2E',
  sky: colors.pineTint,
  grass: '#B9CDA6',
} as const;

type CosmeticFC = () => React.JSX.Element;

// ---- Hats (brim line ~y32) -------------------------------------------------
const HatBeanie: CosmeticFC = () => (
  <G>
    <Path d="M26 36 Q50 6 74 36 Z" fill={MAT.knit} />
    <Rect x={24} y={33} width={52} height={8} rx={4} fill={MAT.knitCuff} />
    <Circle cx={50} cy={12} r={5} fill={MAT.knitCuff} />
  </G>
);

// A snug, brimless cap that hugs the crown of the head (a "skull cap").
const HatSkullcap: CosmeticFC = () => (
  <G>
    <Path d="M26 40 Q50 16 74 40 Q50 33 26 40 Z" fill={MAT.charcoal} />
    <Path d="M50 18 Q50 28 50 33" stroke={MAT.black} strokeWidth={1} opacity={0.4} />
  </G>
);

const HatTophat: CosmeticFC = () => (
  <G>
    <Rect x={37} y={12} width={26} height={22} fill={MAT.black} />
    <Ellipse cx={50} cy={34} rx={26} ry={6} fill={MAT.black} />
    <Rect x={37} y={28} width={26} height={5} fill={MAT.felt} />
    <Ellipse cx={50} cy={12} rx={13} ry={4} fill={MAT.blackTop} />
  </G>
);

// A children's propeller beanie: a colorful little cap with a spinning top.
const HatPropeller: CosmeticFC = () => (
  <G>
    <Path d="M28 38 Q50 18 72 38 Q50 31 28 38 Z" fill={MAT.felt} />
    <Path d="M44 33 Q46 23 50 19 Q52 28 52 35 Z" fill={MAT.knit} />
    <Path d="M58 35 Q58 26 54 20 Q60 24 64 36 Z" fill={MAT.gold} />
    <Line x1={50} y1={19} x2={50} y2={11} stroke={MAT.black} strokeWidth={2} strokeLinecap="round" />
    <Ellipse cx={50} cy={11} rx={12} ry={3} fill={MAT.felt} transform="rotate(20 50 11)" />
    <Ellipse cx={50} cy={11} rx={12} ry={3} fill={MAT.knit} transform="rotate(-20 50 11)" />
    <Circle cx={50} cy={11} r={2.6} fill={MAT.gold} />
  </G>
);

const HatCrown: CosmeticFC = () => (
  <G>
    <Path d="M28 36 L28 18 L38 28 L50 14 L62 28 L72 18 L72 36 Z" fill={MAT.gold} />
    <Path d="M28 36 L72 36 L72 31 L28 31 Z" fill={MAT.goldDeep} />
    <Circle cx={38} cy={20} r={2.2} fill={MAT.feltDeep} />
    <Circle cx={50} cy={16} r={2.2} fill={MAT.feltDeep} />
    <Circle cx={62} cy={20} r={2.2} fill={MAT.feltDeep} />
  </G>
);

const HatCap: CosmeticFC = () => (
  <G>
    <Path d="M26 34 Q50 8 74 34 Z" fill={MAT.felt} />
    <Path d="M48 34 Q74 34 80 42 Q72 38 48 38 Z" fill={MAT.feltDeep} />
    <Circle cx={50} cy={12} r={2.6} fill={MAT.feltDeep} />
  </G>
);

// ---- Face / glasses (eye line ~y52) ---------------------------------------
const FaceShades: CosmeticFC = () => (
  <G>
    <Rect x={34} y={47} width={14} height={10} rx={4} fill={INK} />
    <Rect x={52} y={47} width={14} height={10} rx={4} fill={INK} />
    <Line x1={48} y1={50} x2={52} y2={50} stroke={INK} strokeWidth={2.5} />
    <Rect x={36} y={49} width={4} height={2} rx={1} fill={LIGHT} opacity={0.6} />
    <Rect x={54} y={49} width={4} height={2} rx={1} fill={LIGHT} opacity={0.6} />
  </G>
);

const FaceGlasses: CosmeticFC = () => (
  <G>
    <Circle cx={41} cy={52} r={7} fill={LIGHT} opacity={0.35} stroke={INK} strokeWidth={2} />
    <Circle cx={59} cy={52} r={7} fill={LIGHT} opacity={0.35} stroke={INK} strokeWidth={2} />
    <Line x1={48} y1={52} x2={52} y2={52} stroke={INK} strokeWidth={2} />
  </G>
);

// ---- Accessories (neck ~y86) ----------------------------------------------
const AccessoryBowtie: CosmeticFC = () => (
  <G>
    <Path d="M50 86 L38 80 L38 92 Z" fill={MAT.felt} />
    <Path d="M50 86 L62 80 L62 92 Z" fill={MAT.felt} />
    <Rect x={47} y={83} width={6} height={6} rx={1.5} fill={MAT.feltDeep} />
  </G>
);

const AccessoryScarf: CosmeticFC = () => (
  <G>
    <Path d="M28 84 Q50 96 72 84 L72 92 Q50 102 28 92 Z" fill={MAT.knit} />
    <Path d="M54 88 L62 100 L68 98 L60 86 Z" fill={MAT.knitCuff} />
    <Line x1={56} y1={99} x2={67} y2={97} stroke={LIGHT} strokeWidth={1} opacity={0.5} />
  </G>
);

const AccessoryChain: CosmeticFC = () => (
  <G>
    <Path d="M34 84 Q50 98 66 84" fill="none" stroke={MAT.gold} strokeWidth={3} strokeLinecap="round" />
    <Path d="M34 84 Q50 98 66 84" fill="none" stroke={MAT.goldDeep} strokeWidth={1} strokeLinecap="round" opacity={0.6} />
    <Circle cx={50} cy={95} r={3.5} fill={MAT.gold} stroke={MAT.goldDeep} strokeWidth={0.8} />
  </G>
);

// A balaclava over the face: knit covering with eye + mouth openings.
const AccessorySkimask: CosmeticFC = () => (
  <G>
    <Path d="M24 46 Q24 84 50 84 Q76 84 76 46 Q70 30 50 30 Q30 30 24 46 Z" fill={MAT.ski} />
    <Ellipse cx={41} cy={52} rx={7} ry={5} fill={MAT.hole} />
    <Ellipse cx={59} cy={52} rx={7} ry={5} fill={MAT.hole} />
    <Circle cx={41} cy={52} r={3} fill={INK} />
    <Circle cx={59} cy={52} r={3} fill={INK} />
    <Ellipse cx={50} cy={72} rx={9} ry={3.2} fill={MAT.mouth} />
  </G>
);

// ---- Backgrounds (full canvas, behind all) --------------------------------
const BgGarden: CosmeticFC = () => (
  <G>
    <Rect x={0} y={0} width={100} height={100} fill={MAT.sky} />
    <Path d="M0 72 Q30 58 50 70 Q72 82 100 66 L100 100 L0 100 Z" fill={MAT.grass} />
    <Circle cx={78} cy={22} r={9} fill={MAT.gold} opacity={0.55} />
  </G>
);

const REGISTRY: Record<string, CosmeticFC> = {
  hat_beanie: HatBeanie,
  hat_skullcap: HatSkullcap,
  hat_cap: HatCap,
  hat_tophat: HatTophat,
  hat_propeller: HatPropeller,
  hat_crown: HatCrown,
  face_glasses: FaceGlasses,
  face_shades: FaceShades,
  accessory_bowtie: AccessoryBowtie,
  accessory_scarf: AccessoryScarf,
  accessory_skimask: AccessorySkimask,
  accessory_chain: AccessoryChain,
  bg_garden: BgGarden,
};

/** Renders the cosmetic layer for `key`, or nothing if unknown/none. */
export function CosmeticLayer({ cosmeticKey }: { cosmeticKey: string | null | undefined }) {
  if (!cosmeticKey) return null;
  const Comp = REGISTRY[cosmeticKey];
  return Comp ? <Comp /> : null;
}

export const COSMETIC_KEYS = Object.keys(REGISTRY);

/** Backgrounds paint the whole canvas; others sit on the animal. */
export function isBackgroundCosmetic(key: string | null | undefined): boolean {
  return !!key && key.startsWith('bg_');
}
