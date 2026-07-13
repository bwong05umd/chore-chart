# Choart — Design System

> The chore chart on the fridge, reimagined as a premium paper planner. Warm,
> tactile, hand-placed. Not a kids' app, not a generic AI-default SaaS card stack.

**`theme.ts` is canonical for values. This file is canonical for rules and
behavior.** Never hardcode a color, font, size, space, radius, shadow, or motion
value in a screen or component — import the token from `lib/theme.ts`. When a
value here and in `theme.ts` disagree, `theme.ts` wins and this file is wrong.

---

## Non-negotiables

1. **No pure black, pure white, or cool gray.** Every neutral carries warmth.
   `#000`/`#FFF` exist only as the `shadow` / `highlight` escape hatches — used
   for shadows and top-edge highlights, never for surfaces or text.
2. **No flat fills.** Every surface is either paper (grain texture) or a lifted
   card (`paperRaised` + warm `shadow` + 1px `highlight`). Hard outline borders
   are never the primary separator; the lift does the separating.
3. **No banned fonts.** Never Inter, Roboto, Arial, or the system default, for
   display *or* body. Only Fraunces (`fonts.display*`) and Hanken Grotesk
   (`fonts.body*`).
4. **Status pips are never traffic-light red/yellow/green.** Draw them from the
   palette and distinguish by hue **plus a shape cue**, so they read without
   color (colorblind-safe).
5. **Raw accents never carry small body copy.** `clay` / `pine` / `marigold` are
   for fills, large labels, chrome, and icons only.
   - *Carve-out:* the darkened variants `clayDeep` / `pineDeep` / `marigoldDeep`
     exist specifically to carry **small labels and icons legibly**, and only on
     their own matching tint or on paper. `onClay` / `onPine` carry text/icons on
     top of solid `clay` / `pine` fills. Body copy is always `ink` / `inkSoft`.
6. **One hero moment: the Stamp.** Everything else stays quiet so the mark-complete
   beat lands.
7. **The house meter is alive, never a mascot.** Idle breathing + mood, like a
   houseplant leaning to light — never a bouncing character.
8. **All motion gates behind reduce-motion**, and state is *always* conveyed
   without motion (filled well + pip), never by animation alone.

---

## Palette

Semantic roles below; **hex values live in `theme.ts` (`colors`)** — do not
duplicate them here.

| Token | Purpose |
|-------|---------|
| `paper` | App background — aged planner cream, the base everything sits on. |
| `paperRaised` | Card surfaces — lifts off the page without a hard border. |
| `paperSunken` | Wells & insets (stamp well, inputs, "Up For Grabs" tray) — pressed *into* the page. |
| `line` | Hairline rules & soft card edges — a whisper, never a box. |
| `ink` | Primary text & headings (warm espresso). |
| `inkSoft` | Secondary text, "Next:" subscripts. |
| `inkFaint` | Placeholders, disabled, tertiary metadata, empty-well icon. |
| `clay` | **Primary accent** — stamp ink, primary buttons, active/selected, overdue. |
| `clayDeep` | Pressed clay / seal ring; legible small labels on clay tint/paper. |
| `pine` | **Secondary accent** — done/positive, healthy meter, confirms. |
| `pineDeep` | Pressed pine / deep meter; legible small labels on pine tint (e.g. "done by"). |
| `pineSoft` | Between-states pine — the "content" house-meter mood. |
| `marigold` | **Supporting (rewards only)** — spin, streak flame, locked-cosmetic teasers, badges. |
| `marigoldDeep` | Legible gold — small text/icons on `marigoldTint` (e.g. streak count). |
| `clayTint` / `pineTint` / `marigoldTint` | Soft fills & halos (pip halos, pressed states, spin-available badge, done-card fill). |
| `onClay` / `onPine` | Text/icons placed on solid `clay` / `pine` fills. |
| `status.done` / `.pending` / `.overdue` | Pip hues — see Status pips. |
| `statusTint.done` / `.pending` / `.overdue` | Soft backing behind a pip / overdue pulse halo. |
| `shadow` | Warm-brown shadow color — the *only* near-black; shadows/elevation only. |
| `highlight` | 1px top-edge paper highlight — the *only* white; use at low opacity. |

Contrast: body text is always `ink`/`inkSoft`. Accents on `paper` clear only
large/UI text, not small copy (see Non-negotiable 5).

---

## Status pips

Access via `lib/choreStatus.ts` (`statusColor`, `statusTint`, `statusLabel`) —
never read `colors.status` inline. Hue + shape, one per state:

- **Done** — filled disc (`status.done`) with a check icon.
- **Pending** — hollow ring (`status.pending`), no fill.
- **Overdue** — filled disc (`status.overdue`) with a slow pulsing `statusTint.overdue`
  halo. Overdue uses the loudest brand color (clay) so it floats up — terracotta,
  not emergency red.

The progression pine → gold → clay stays entirely inside the palette.

---

## Typography

Load the exact `@expo-google-fonts` weights in `app/_layout.tsx` before render;
every family string is defined in `fonts` (RN selects weight by family name). Use
the ready-made `type` styles — spread them, don't rebuild:

- `display` — screen titles ("Today").
- `h1` — card chore name. `h2` — section headers.
- `body` / `bodyStrong` — default copy.
- `label` — owner names, buttons. `caption` — subscripts, metadata.
- `overline` — tiny uppercase eyebrows.

`fonts.displayBlack` (Fraunces 900) is reserved for the largest brand/wordmark
titles (splash, welcome). Sizes/line-heights/tracking all live in `theme.ts`.

---

## Spacing, radius, elevation

- **Spacing** — 4pt base (`space`). Screen gutters and card padding use
  `layout.screenGutter` / `layout.cardPadding` (16); stacked-card gap
  `layout.cardGap` (12). Prefer `space`/`layout` tokens over magic numbers.
- **Radius** — cards use `radius.lg` (rounded, not bubbly); pills/chips `radius.pill`;
  inner elements (well, avatars, icon chips) `radius.md`. Use `borderCurve:
  'continuous'` on rounded surfaces.
- **Elevation** — `shadow.card` / `raised` / `press` only. Shadows are warm brown
  and low; **always pair a shadow with a 1px `highlight` top edge** (~40% opacity).

---

## Texture

1. **Paper grain** — one tiled, very-low-opacity grain PNG over `paper`
   backgrounds at the root (`components/PaperBackground.tsx`,
   `assets/textures/grain.png`). Felt more than seen.
2. **Card lift** — `paperRaised` + warm `shadow` + 1px `highlight`. No outline
   border as the separator.

---

## The Stamp

The core loop's verb is *mark complete*: it must feel like pressing a rubber
stamp / wax seal. Owned by `StampButton` + `Stamp`.

**Resting** — each card has a recessed `paperSunken` **well** on its right edge
with a dashed ring and a faint icon: visibly an empty slot waiting for a stamp.

**The press** — the whole choreography finishes under `motion.duration.stampBudget`
(600ms) so the <30s loop never stalls:

1. Well presses in and springs back (`motion.spring.gentle`).
2. The clay wax-seal stamp lands with overshoot (`motion.spring.stamp`), rotated a
   deterministic ±`motion.stamp.rotationJitterDeg` so it looks hand-placed.
3. A `clayTint` ink-bleed ring scales to `motion.stamp.inkBleedTo` and fades.
4. One `Haptics.impactAsync(Medium)` at contact.
5. Celebration: a short paper-bit confetti puff (`components/Confetti.tsx`, palette
   colors) while the house meter ticks up on a spring.
6. Settle: the stamp is the permanent done state; the card re-sorts down with a
   layout spring.

**Undo** — long-press a stamped card: the sticker peels off (reverse rotate +
scale) back to pending. No confirm dialog for a single undo.

**Reduce-motion** — stamp cross-fades in (no bounce, confetti, or rotation);
haptic still fires; the filled well + pip carry the state.

---

## Animation philosophy

- **Physical, not robotic** — springs (`motion.spring`) over linear easing; things
  overshoot a hair and settle. Nothing slides or fades on a straight line.
- **One hero, everything else quiet** — nav/sheet/tap transitions are ~120–240ms
  (`motion.duration`), gentle, almost unnoticed.
- **Idle life** — the house meter breathes (`motion.idle`) and shifts mood with its
  value (`thriving` pine → `content` `pineSoft` → `wilting` toward clay). The
  spin-available badge has a faint pulse.
- **Loss-aversion, gently** — streak flame (`marigold`) and the always-slightly-
  unfinished locked cosmetic invite return without shouting.
- **Reduce-motion** stops all idle loops and makes transitions instant cross-fades.

---

## Anti-patterns

- Hardcoded hex, font family, size, or spacing anywhere outside `theme.ts`.
- Traffic-light red/yellow/green pips, or pips distinguished by color alone.
- `#000` / `#FFF` (or cool gray) on a surface or as text.
- Flat fills; hard outline borders used as the primary separator.
- Raw `clay`/`pine`/`marigold` on small body copy.
- A shadow without its paired top `highlight`.
- Marigold used anywhere but reward/streak/delight surfaces.
- The house meter behaving like a bouncing mascot.
- Motion as the only signal of a state change.
- Confetti / celebration outside the single stamp beat.
- Reading `colors.status` / `colors.statusTint` inline instead of the
  `choreStatus` helpers.

---

## Token map

Read `lib/theme.ts` directly — it is the single, authoritative export shape
(`colors`, `fonts`, `type`, `space`, `layout`, `radius`, `shadow`, `motion`, plus
the aggregate `theme` and `StatusKind` / `Theme` types). This file intentionally
does **not** mirror it, to avoid drift.

---

## Known Implementation Gaps

Living checklist — actual mismatches between shipped code and these rules.

- [x] `components/PaperBackground.tsx` — `GRADIENT_TOP` / `GRADIENT_BOTTOM` now
      live in `theme.ts` as `colors.paperGradientTop` / `colors.paperGradientBottom`.
- [x] `components/ChoreCard.tsx` — stamp-celebration confetti now reads
      `motion.stamp.confettiCount` (5) instead of a hardcoded `14`, matching the
      "short puff" intent. (Spin/reward confetti in `SpinModal` is a separate,
      out-of-scope reward surface — see the last gap.)
- [ ] `components/avatars/cosmetics.tsx` — illustration palette hardcodes several
      hexes (`goldDeep`, `blackTop`, `charcoal`, `ski`, `mouth`, `grass`). Decide
      whether avatar art is out-of-scope for `theme.ts` or promote to tokens.
- [ ] Stamp well ships as a `radius.md` rounded square, not the "circular inset"
      older copy implied. Rule above now says "recessed well"; confirm that's the
      intended shape.
- [ ] The rewards / spin / avatar / animal / shop surfaces (`(tabs)/rewards.tsx`,
      `ShopSheet`, `Spin*`, `StreakRestore*`, `avatars/`) are undocumented here.
      Either bring them into this design system or explicitly scope them out.
