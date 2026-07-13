@AGENTS.md

# Choart

A gamified chore-tracking mobile app. This file documents the scaffold and the
conventions all future work must follow. Keep it current when structure changes.

## Stack

| Tool | Version | Notes |
|------|---------|-------|
| Expo | ~54.0.0 (SDK 54) | Pinned to SDK 54: latest SDK the public Expo Go on the App Store supports (55/56 not yet approved). Read versioned docs: https://docs.expo.dev/versions/v54.0.0/ |
| React Native | 0.81.5 | |
| React | 19.1.0 | |
| TypeScript | ~5.9.2 | `strict` mode on |
| Expo Router | ~6.0.24 | File-based navigation |
| @supabase/supabase-js | ^2.108.2 | Backend, auth, data |
| @react-native-async-storage/async-storage | 2.2.0 | Supabase session persistence |
| react-native-reanimated | ~4.1.1 | Stamp/meter animation (New Arch; `react-native-worklets/plugin` in babel.config.js) |
| react-native-worklets | 0.5.1 | Reanimated 4 worklets runtime |
| react-native-gesture-handler | ~2.28.0 | |
| react-native-safe-area-context | ~5.6.0 | |
| react-native-screens | ~4.16.0 | |
| expo-haptics / expo-linear-gradient / expo-font | SDK 54 | Stamp haptic, paper gradient, Google Fonts |

Entry point is `expo-router/entry` (set as `main` in package.json). There is no
`App.tsx` — the app starts from `app/_layout.tsx`.

## Folder structure

```
app/          Screens & navigation. Expo Router file-based routes.
              _layout.tsx is the root layout; index.tsx is the home route ("/").
components/    Reusable, presentational UI components. No data fetching here.
lib/          Clients & shared utilities. supabase.ts is the single Supabase client.
types/        Shared TypeScript types, incl. generated Supabase DB types.
hooks/        Custom React hooks (data fetching, shared stateful logic).
assets/       Static images/icons referenced by app.json.
```

## Running the app

```bash
npx expo start        # then press i (iOS), a (Android), or scan QR in Expo Go
npm run typecheck     # tsc --noEmit
npm run lint          # eslint (eslint-config-expo, flat config in eslint.config.js)
npm test              # jest (jest-expo preset) — unit tests in __tests__/
npx expo export --platform ios   # headless bundle check (CI / verification)
```

First-time setup: `cp .env.example .env` and fill in real Supabase values.

## Quality gates

- **Stop hook** (`.claude/hooks/stop-check.sh`, wired in `.claude/settings.json`):
  runs `tsc --noEmit` + `eslint` when a turn ends and blocks on any error, so
  type/lint mistakes are caught before hand-off. Keep the lint baseline clean —
  the hook fails on *errors* only (warnings pass), so a real error anywhere
  blocks every turn until fixed.
- **Tests** live in `__tests__/` (`*.test.ts`), one file per source module. Focus
  on pure logic — date/period math (`lib/period.ts`), status/reward mapping —
  where mobile bugs hide and tests are cheap. Data-fetching hooks and native/RN
  UI are out of scope. Run `npm test` to self-verify after touching that logic.

## Environment variables

- Only vars prefixed `EXPO_PUBLIC_` are exposed to app code (`process.env.EXPO_PUBLIC_*`).
  They are inlined at build time, so changes require restarting Metro.
- Required: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- The anon key is client-safe. **Never** put service-role keys or other secrets in
  `EXPO_PUBLIC_*` or in `.env.example`.
- `.env` is gitignored; `.env.example` is committed and must list every required
  var with a placeholder value.

## Conventions

**Routing & files**
- Routes live only in `app/`. Filenames map to URLs (`app/profile.tsx` → `/profile`).
  Use folders + `_layout.tsx` for nested stacks/tabs; `[id].tsx` for dynamic routes.
- One screen component per route file, default-exported.
- Keep route files thin: they compose `components/` and call `hooks/`.

**Components**
- One component per file. Component files use `PascalCase.tsx` (e.g. `ChoreCard.tsx`),
  default-exported and named the same as the file.
- Components are presentational: props in, JSX out. No direct Supabase calls.
- Styling via `StyleSheet.create` at the bottom of the file.

**Hooks**
- `camelCase.ts` starting with `use` (e.g. `useChores.ts`). Default or named export
  matching the hook name.

**Supabase access**
- Import the shared client from `lib/supabase.ts` only — never call `createClient`
  elsewhere.
- All queries/mutations live in `hooks/` (or a `lib/` data module), never inline in
  components or route files. Screens consume hooks.
- Type query results against the generated DB types in `types/` once a schema exists
  (`supabase gen types typescript` → `types/database.ts`, re-exported from `types/index.ts`).

**Types**
- Shared types go in `types/`. Co-locate truly local types with their component.
- Avoid `any`; `strict` is on.

**General**
- Imports order: external packages, then local (`@/` or relative). Prefer named exports
  for utilities, default exports for screens/components.
- Install native/Expo deps with `npx expo install <pkg>` (picks SDK-compatible versions),
  not raw `npm install`.
- `.npmrc` sets `legacy-peer-deps=true` to resolve an expo-router/react-dom peer
  mismatch — keep it.
