# Payments (in-app purchases)

Choart sells two **consumable** in-app products:

| Product id | What it grants | Price |
|---|---|---|
| `choart_spins_5` | +5 animal spins | $4.99 |
| `choart_streak_restore` | Restores a broken streak | $0.99 |

Because these are digital goods consumed in the app, Apple (Guideline 3.1.1) and
Google require their in-app purchase systems — **not** Stripe. We use
[RevenueCat](https://www.revenuecat.com/) to wrap StoreKit / Play Billing.

## How it fits together

```
App (RevenueCat SDK)  ──purchase──▶  App Store / Play Billing
        │                                   │
        │ Purchases.logIn(supabase user id) │  charge clears
        │ active_household_id attribute      ▼
        │                          RevenueCat  ──webhook──▶  Supabase Edge Function
        │                                                    revenuecat-webhook
        │                                                        │ service role
        ▼                                                        ▼
  re-reads streak/spins  ◀──────────  grant_animal_spins() / restore_streak_for()
```

Fulfillment is **server-side only** — the app never grants itself currency, so a
modified client can't mint free spins. The app just starts the purchase and then
polls the relevant RPC until the grant lands.

## Code map

- `lib/products.ts` — product ids + display metadata (single source of truth).
- `lib/purchases.ts` — RevenueCat SDK wrapper. No-ops gracefully in Expo Go.
- `hooks/useShop.ts` — prices + purchase flow + post-purchase polling.
- `hooks/useStreakRestore.ts` — reads restore eligibility; once-per-loss dismissal.
- `components/ShopSheet.tsx` — the buy UI at the bottom of the Rewards tab.
- `components/StreakRestoreModal.tsx` + `StreakRestoreGate.tsx` — the login prompt
  after a streak loss.
- `supabase/migrations/20260630140000_iap_purchases.sql` — grant/restore RPCs,
  `streak_restore_status`, the `lost_streak` snapshot, `purchase_events` ledger.
- `supabase/functions/revenuecat-webhook/` — the fulfillment webhook.

## One-time setup (required before purchases work)

1. **Database**: apply the migration.
   ```bash
   supabase db push      # or the Supabase MCP apply_migration
   ```

2. **Edge function**: deploy + set secrets.
   ```bash
   supabase functions deploy revenuecat-webhook --no-verify-jwt
   supabase secrets set REVENUECAT_WEBHOOK_SECRET=<a-long-random-string>
   # SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically.
   ```

3. **Store products**: in App Store Connect (and Google Play), create two
   **consumable** products with ids `choart_spins_5` and `choart_streak_restore`
   at $4.99 and $0.99.

4. **RevenueCat**:
   - Add your iOS and Android apps; paste the store credentials.
   - Add both products and put them in an **Offering** (the app reads
     `offerings.current.availablePackages`).
   - Integrations → Webhooks → set the URL to the deployed function and the
     `Authorization` header to the same `REVENUECAT_WEBHOOK_SECRET`.
   - Copy the **public** SDK keys into `.env`
     (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`).

5. **Dev build**: StoreKit can't run in Expo Go — build a dev client.
   ```bash
   eas build --profile development --platform ios
   ```
   In Expo Go the shop shows a "needs the full app build" note and the buttons
   are disabled, so the rest of the app still runs.

## Targeting

Purchases credit the buyer's **active household** (`useHousehold().householdId`),
passed to RevenueCat as the `active_household_id` subscriber attribute and read
back by the webhook. Today that resolves to the user's single household; it's
already wired to follow the active one if multi-household support lands.
