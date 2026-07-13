/**
 * theme.ts — Choart design tokens.
 *
 * The single source of truth for color, type, spacing, radius, elevation, and
 * motion. Every screen and component imports from here. Per DESIGN.md, no
 * hardcoded colors / fonts / sizes are allowed anywhere else.
 *
 * See DESIGN.md for the rationale behind each value.
 */

/* ------------------------------------------------------------------ *
 * Color — warm paper system + two confident accents + reward gold.
 * No pure black, no pure white, no cool grays.
 * ------------------------------------------------------------------ */

export const colors = {
  // Paper (warm neutrals)
  paper: '#F4EDDF', // app background — aged planner cream
  paperRaised: '#FBF6EC', // card surfaces — lifts off the page
  paperSunken: '#EBE2CF', // wells & insets — pressed into the page
  paperGradientTop: '#F8F2E6', // warm top-left highlight of the paper base gradient
  paperGradientBottom: '#EFE6D5', // slightly deeper bottom-right of the paper base gradient
  line: '#E2D8C4', // hairline rules & soft card edges

  // Ink (text — warm near-blacks)
  ink: '#2E2A23', // primary text / headings (warm espresso)
  inkSoft: '#6C6456', // secondary text, "Next:" subscripts
  inkFaint: '#A99E89', // placeholders, disabled, tertiary

  // Accents
  clay: '#C75D3C', // PRIMARY — stamp ink, primary actions, overdue
  clayDeep: '#A8472C', // pressed clay / seal ring
  pine: '#2F5D50', // SECONDARY — done / thriving / confirm
  pineDeep: '#244A40', // pressed pine / deep meter
  marigold: '#E0A33A', // SUPPORTING — rewards / spin / streak only
  marigoldDeep: '#9A6A1E', // legible gold — text/icons on marigoldTint
  pineSoft: '#4E7A6B', // between-states pine — "content" house mood

  // Accent tints (soft fills & halos)
  clayTint: '#F1D9CE',
  pineTint: '#D6E2DC',
  marigoldTint: '#F5E6C6',

  // On-accent text
  onClay: '#FBF6EC',
  onPine: '#FBF6EC',

  // Status pips — no traffic light (see DESIGN.md §2)
  status: {
    done: '#2F5D50', // pine
    pending: '#C99A3F', // muted gold (calmer than marigold)
    overdue: '#C75D3C', // clay
  },

  // Status halos (soft backing behind a pip / behind overdue pulse)
  statusTint: {
    done: '#D6E2DC',
    pending: '#F0E3C4',
    overdue: '#F1D9CE',
  },

  // Pure white / black escape hatches — use only for shadows/highlights,
  // never for surfaces or text.
  shadow: '#5B4A2E', // warm brown shadow color
  highlight: '#FFFFFF', // 1px top-edge paper highlight (use at low opacity)
} as const;

/* ------------------------------------------------------------------ *
 * Fonts — Fraunces (display) + Hanken Grotesk (body).
 * Family names match the @expo-google-fonts package exports; load them in
 * app/_layout.tsx before rendering. RN selects weight by family name, not by
 * fontWeight, so each weight is a distinct family string.
 * ------------------------------------------------------------------ */

export const fonts = {
  // Display — Fraunces
  display: 'Fraunces_600SemiBold',
  displayMedium: 'Fraunces_500Medium',
  displayBold: 'Fraunces_700Bold',
  displayBlack: 'Fraunces_900Black',

  // Body — Hanken Grotesk
  body: 'HankenGrotesk_400Regular',
  bodyMedium: 'HankenGrotesk_500Medium',
  bodySemibold: 'HankenGrotesk_600SemiBold',
  bodyBold: 'HankenGrotesk_700Bold',
} as const;

/* ------------------------------------------------------------------ *
 * Type scale — each token is a ready-to-spread text style.
 * letterSpacing in px (RN units).
 * ------------------------------------------------------------------ */

export const type = {
  display: {
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  h1: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  h2: {
    fontFamily: fonts.display,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.1,
    color: colors.ink,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
  },
  bodyStrong: {
    fontFamily: fonts.bodySemibold,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
  },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  caption: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.inkSoft,
  },
  overline: {
    fontFamily: fonts.bodySemibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: colors.inkSoft,
  },
} as const;

/* ------------------------------------------------------------------ *
 * Spacing — 4pt base.
 * ------------------------------------------------------------------ */

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/* Common layout constants derived from the scale. */
export const layout = {
  screenGutter: space.lg, // 16 — left/right screen padding
  cardGap: space.md, // 12 — gap between stacked cards
  cardPadding: space.lg, // 16 — card internal padding
} as const;

/* ------------------------------------------------------------------ *
 * Radius — rounded-but-not-bubbly.
 * ------------------------------------------------------------------ */

export const radius = {
  sm: 10,
  md: 16,
  lg: 22, // cards
  pill: 999,
} as const;

/* ------------------------------------------------------------------ *
 * Elevation — soft, warm-brown, low. Pair with a 1px top highlight.
 * Spread directly into a View style.
 * ------------------------------------------------------------------ */

export const shadow = {
  card: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 12,
    shadowOpacity: 0.1,
    elevation: 3, // Android
  },
  raised: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    shadowOpacity: 0.13,
    elevation: 8,
  },
  press: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    shadowOpacity: 0.08,
    elevation: 1,
  },
} as const;

/* ------------------------------------------------------------------ *
 * Motion — physical, spring-based. Quiet everywhere except the Stamp.
 * Plain config objects (no reanimated import) so the theme stays
 * dependency-free; pass these into withSpring / withTiming at call sites.
 * ------------------------------------------------------------------ */

export const motion = {
  // Spring presets
  spring: {
    // Default tactile spring — card press, layout settle.
    gentle: { damping: 18, stiffness: 180, mass: 1 },
    // The Stamp "thunk" — snappy with a touch of overshoot.
    stamp: { damping: 12, stiffness: 320, mass: 0.9 },
    // Meter fill — smooth, weighty, minimal overshoot.
    meter: { damping: 22, stiffness: 140, mass: 1 },
  },
  // Timing durations (ms) for quiet UI transitions / cross-fades.
  duration: {
    instant: 120,
    fast: 180,
    base: 240,
    // The whole Stamp choreography must finish under this (DESIGN.md §6).
    stampBudget: 600,
  },
  // House-meter idle breathing loop.
  idle: {
    breatheMs: 4000,
    breatheScale: 0.012, // ±1.2% scale
  },
  // Stamp specifics.
  stamp: {
    rotationJitterDeg: 7, // placed at a random ±7°
    overshootScale: 1.12,
    confettiCount: 5,
    inkBleedTo: 1.6, // ink ring scales to 1.6x then fades
  },
} as const;

/* ------------------------------------------------------------------ *
 * Aggregate export — `import { theme } from '@/lib/theme'` if preferred.
 * ------------------------------------------------------------------ */

export const theme = {
  colors,
  fonts,
  type,
  space,
  layout,
  radius,
  shadow,
  motion,
} as const;

export type Theme = typeof theme;
export type StatusKind = keyof typeof colors.status;
