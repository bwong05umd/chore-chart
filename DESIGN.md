# Choart — Design System

> The aesthetic in one line: **the chore chart on the fridge, reimagined as a
> premium paper planner.** Warm, tactile, hand-placed. Not a kids' app, not a
> generic AI-default SaaS card stack. Every member of a house — roommates or a
> family — should feel like this was designed by someone who cares about paper,
> ink, and stickers.

This file is the source of truth for the visual language. Step 2 (`theme.ts`)
encodes everything here as tokens; nothing below should ever be hardcoded in a
screen.

---

## 1. Palette

Built as a **warm paper system** (neutrals that read as aged planner stock) plus
**two confident accents** and one supporting reward-gold. No cool grays, no pure
black, no pure white anywhere — every neutral carries warmth so the screen feels
like paper under a warm lamp, not a glass panel.

### Paper (neutrals)

| Token | Hex | Use | Why |
|-------|-----|-----|-----|
| `paper` | `#F4EDDF` | App background | Warm cream, like a planner page. The base everything sits on. |
| `paperRaised` | `#FBF6EC` | Card surfaces | A shade lighter/warmer than `paper` so cards lift off the page without needing a hard border. |
| `paperSunken` | `#EBE2CF` | Wells & insets | "Up For Grabs" tray, input fields, the stamp well — recessed areas that read as pressed *into* the page. |
| `line` | `#E2D8C4` | Hairline rules & card edges | Soft pencil-rule divider. Borders are whispers, never boxes. |

### Ink (text — warm near-blacks, never `#000`)

| Token | Hex | Use |
|-------|-----|-----|
| `ink` | `#2E2A23` | Primary text, headings. Warm espresso. |
| `inkSoft` | `#6C6456` | Secondary text, the "Next: Ellie" subscript. |
| `inkFaint` | `#A99E89` | Placeholders, disabled, tertiary metadata. |

### Accents (two confident, one supporting)

| Token | Hex | Role | Why this color |
|-------|-----|------|----------------|
| `clay` | `#C75D3C` | **Primary accent.** Stamp ink, primary buttons, active/selected, overdue attention. | Terracotta red-orange = the color of a rubber stamp pressed in ink. It's the single most "on brand" choice: warm, confident, grown-up, energetic without being alarm-red. Carries the whole stamp motif. |
| `pine` | `#2F5D50` | **Secondary accent.** Done/positive states, healthy house meter, confirmations. | Deep botanical green. Calm and adult — balances clay's heat. Reads as "complete / thriving" without being traffic-light "go-green." |
| `marigold` | `#E0A33A` | **Supporting (rewards only).** Spin wheel, streak flame, locked-cosmetic teasers, badges. | Golden amber, used *sparingly* and only around delight/reward surfaces so reward moments feel special and don't dilute the two primaries. |

### Accent tints (for fills & soft states — generated, listed for reference)

| Token | Hex | Use |
|-------|-----|-----|
| `clayTint` | `#F1D9CE` | Soft clay fill (overdue pip halo, pressed states) |
| `pineTint` | `#D6E2DC` | Soft pine fill (done pip halo) |
| `marigoldTint` | `#F5E6C6` | Soft gold fill (spin-available badge) |

**Contrast note:** `ink` on `paper` ≈ 11:1, `clay` on `paper` ≈ 4.0:1 (large/UI
text only), white on `clay` ≈ 4.1:1. Body text always uses `ink`/`inkSoft`;
accents are for fills, large labels, and chrome — never small body copy.

---

## 2. Status pips (no traffic light)

The brief forbids default red/yellow/green. Pips are drawn from the palette so
they feel like part of the same ink set, distinguished by **hue + a tiny shape
cue** (not color alone — also helps colorblind users):

| Status | Color | Shape cue | Token |
|--------|-------|-----------|-------|
| **Done** | `pine` `#2F5D50` | filled disc with a stamp/check | `status.done` |
| **Pending** | `marigold` `#E0A33A` muted → `#C99A3F` | hollow ring | `status.pending` |
| **Overdue** | `clay` `#C75D3C` | filled disc with a soft pulsing halo (`clayTint`) | `status.overdue` |

Rationale: pine→gold→clay is a warm, restrained progression that lives entirely
inside the brand palette. Overdue uses the primary clay (the app's loudest color)
so attention floats up, but it's terracotta, not emergency red.

---

## 3. Typography

**Hard constraint honored:** no Inter, Roboto, Arial, or system default — for
*either* display or body.

### Display font — **Fraunces** ✅ (selected)

https://fonts.google.com/specimen/Fraunces
A soft "old-style" serif with optical sizing and a characterful, slightly wonky
display cut (the `SOFT` and `WONK` axes). Feels editorial, warm, and hand-made —
exactly the premium-scrapbook register. Headers in Fraunces look like a nicely
letterpressed planner cover. Variable font, so we get weight + optical size
cheaply. Wired as the `display` font family in `theme.ts`.

*(Considered and set aside: Bricolage Grotesque — more contemporary/roommate-leaning.)*

### Body font — **Hanken Grotesk** (recommended, swappable)

https://fonts.google.com/specimen/Hanken+Grotesk
A warm humanist sans with excellent small-size legibility — pairs cleanly under
both display options and stays well clear of the banned fonts. Carries all the
secondary text, numbers, and UI labels.

### Type scale (in `theme.ts` as `type`)

| Token | Size / Line | Font | Use |
|-------|-------------|------|-----|
| `display` | 32 / 38 | Display, ~9pt optical | Screen titles ("Today") |
| `h1` | 24 / 30 | Display | Card chore name |
| `h2` | 19 / 25 | Display | Section headers ("Up For Grabs") |
| `body` | 16 / 23 | Body | Default copy |
| `label` | 14 / 19 | Body, medium | Owner name, buttons |
| `caption` | 12.5 / 17 | Body | "Next: Ellie" subscript, metadata |
| `overline` | 11 / 14, +8% tracking, uppercase | Body, semibold | Tiny section eyebrows |

---

## 4. Spacing, radius, elevation

### Spacing — 4pt base (`space`)

`xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 · xxxl 48`

Screen gutters = `lg` (16). Card internal padding = `lg`→`xl`. Gap between
stacked cards = `md` (12).

### Radius (`radius`)

`sm 10 · md 16 · lg 22 · pill 999`

Cards use `lg` (22) — rounded and friendly but **not bubbly**. Pills/chips use
`pill`. Inner elements (stamp well, avatars) use `md`.

### Elevation (`shadow`) — soft, warm-tinted, low

Shadows are **warm brown**, never neutral black, and always low + diffuse so
cards feel like paper resting on paper, not floating glass.

```
shadowColor: '#5B4A2E'  (warm brown)
card:   offset 0/3,  radius 12, opacity 0.10
raised: offset 0/6,  radius 20, opacity 0.13   (modals, claimed-card lift)
press:  offset 0/1,  radius 4,  opacity 0.08    (pressed state)
```

Pair every shadow with a faint 1px top highlight (`#FFFFFF` @ ~40%) on the card
top edge to sell the "layered paper" feel.

---

## 5. Texture

Flat fills are banned by the brief. Two cheap, performant layers:

1. **Paper grain** — a single tiled, low-opacity (≈3–5%) noise/grain PNG laid
   over `paper` backgrounds (one `<ImageBackground>` at the root, `repeat`).
   Subtle enough you feel it more than see it.
2. **Card lift** — `paperRaised` fill + the warm soft shadow + the 1px top
   highlight. No outline border; the lift does the separating.

Asset to add: `assets/textures/grain.png` (seamless, ~256×256, monochrome). I'll
generate/source this in the reference-screen step.

---

## 6. The signature motif — the **Stamp**

> The core loop's central verb is *mark complete*. It must feel like **pressing
> a rubber stamp / placing a sticker** onto the chart. This is the one hero
> moment in the whole app; everything else stays quiet so this lands.

### Resting state
Each chore card has, on its right edge, a **stamp well**: a `paperSunken`
circular inset with a dashed/embossed ring — visibly an *empty slot waiting for
a stamp* (like the empty square on a loyalty card). It silently invites the tap.

### The press (mark-complete interaction)
On tap, in sequence, all under **600ms** so it never slows the <30s loop:

1. **Card press** — card scales to `0.98` and settles (spring). Tactile "I
   pressed something physical."
2. **Stamp lands** — a disc stamp (the chore's icon inside a scalloped
   postage-edge / wax-seal shape, inked in `clay`) drops into the well:
   - scale `0.6 → 1.12 → 1.0` (overshoot spring) — the "thunk" of contact.
   - rotation set to a **small random angle (−7° to +7°)** so every stamp looks
     hand-placed, never mechanically perfect.
3. **Ink bleed** — a `clayTint` ring scales `1.0 → 1.6` while fading to 0 around
   the stamp (the ink spreading into paper).
4. **Haptic** — a single `Haptics.impactAsync(Medium)` at the moment of contact
   (step 2's overshoot peak). The physical "thunk."
5. **Celebration (the core-loop beat)** — 4–6 small **paper-bit confetti**
   (palette-colored tiny rectangles) puff up and flutter down over ~500ms.
   Simultaneously the **house meter ticks up** with a spring on the fill.
6. **Settle** — the stamp stays as the card's permanent *done* state; the well
   is now filled. Card re-sorts toward the bottom (done section) with a layout
   spring.

### Undo
Long-press a stamped card → the sticker **peels** off (reverse rotation + scale,
a tiny "peel" curl on one corner) and the card returns to pending. No
destructive confirm dialog for a single undo.

### Accessibility
All of the above gates behind `prefers-reduced-motion`: when reduced, the stamp
**cross-fades** in (no bounce, no confetti, no rotation), haptic still fires.
State change is always conveyed by the filled well + pip, never motion alone.

---

## 7. Animation philosophy

- **Physical, not robotic.** Springs (react-native-reanimated) over linear
  easing. Things have weight: they overshoot a hair and settle. Nothing slides
  in flatly or fades on a straight line.
- **One hero, everything else quiet.** The stamp is the loud moment. UI
  transitions (sheets, taps, nav) are 150–250ms, gentle, almost unnoticed.
- **Idle life.** Key living elements breathe instead of sitting dead:
  - **House meter** has a slow ~4s breathing loop (subtle scale/translate) and
    **mood states tied to its value** — `thriving` (pine, perky), `content`
    (neutral), `wilting` (drifts toward clay, slight droop) when chores are
    missed and the meter decays. It should feel alive, never cartoonish — think
    a houseplant leaning to light, not a bouncing mascot.
  - **Spin-available badge** has a faint pulse so tomorrow's spin quietly calls
    you back.
- **Loss-aversion, gently visualized.** Streak flame (`marigold`) and the
  always-slightly-unfinished locked cosmetic give a reason to return without
  shouting.
- **Respect reduce-motion** everywhere; all idle loops stop, transitions become
  instant cross-fades.

---

## 8. Token map (preview of `theme.ts` shape — Step 2)

```ts
export const colors = {
  paper, paperRaised, paperSunken, line,
  ink, inkSoft, inkFaint,
  clay, pine, marigold,
  clayTint, pineTint, marigoldTint,
  status: { done: pine, pending: '#C99A3F', overdue: clay },
};
export const type = { display, h1, h2, body, label, caption, overline };
export const space = { xs:4, sm:8, md:12, lg:16, xl:24, xxl:32, xxxl:48 };
export const radius = { sm:10, md:16, lg:22, pill:999 };
export const shadow = { card, raised, press };
export const fonts = { display: 'Fraunces', body: 'HankenGrotesk' };
export const motion = { /* spring configs, durations, reduceMotion helper */ };
```

---

## Status

Display font: **Fraunces** ✅ selected. Everything else above is committed
pending your approval. On your go-ahead I move to Step 2 (`theme.ts`).
