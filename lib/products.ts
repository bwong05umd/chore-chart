// products.ts — the catalog of in-app purchases, in one place.
//
// `id` MUST match the product identifier you create in App Store Connect /
// Google Play and attach to a RevenueCat Offering, AND the ids the webhook
// (`supabase/functions/revenuecat-webhook`) maps to grants. Keep all three in
// sync. `fallbackPrice` is shown only until the store's localized price loads.

export type ProductMeta = {
  id: string;
  title: string;
  /** What the buyer receives, for the shop subtitle. */
  blurb: string;
  /** Display price used before the live store price resolves. */
  fallbackPrice: string;
};

export const PRODUCTS = {
  spins: {
    id: 'choart_spins_5',
    title: '5 Animal Spins',
    blurb: 'Five spins on the animal wheel',
    fallbackPrice: '$4.99',
  },
  streakRestore: {
    id: 'choart_streak_restore',
    title: 'Restore Streak',
    blurb: 'Bring a broken streak back to life',
    fallbackPrice: '$0.99',
  },
} as const satisfies Record<string, ProductMeta>;

export type ProductKey = keyof typeof PRODUCTS;
