// purchases.ts — the single RevenueCat (StoreKit / Play Billing) entry point.
//
// Why RevenueCat and not Stripe: spins and streak restores are digital goods
// consumed inside the app, so Apple (Guideline 3.1.1) and Google require their
// in-app purchase systems. RevenueCat wraps both. Fulfillment (granting the
// spins / restoring the streak) is NOT done here — it happens server-side in the
// `revenuecat-webhook` edge function. This file only starts a purchase and
// reports whether the store transaction succeeded.
//
// IMPORTANT: the native module does not exist in Expo Go. Every call here is
// guarded so the app degrades gracefully (isPurchasesAvailable === false) until
// it runs in a development build. See PAYMENTS.md for setup.

import { Platform } from 'react-native';

import { PRODUCTS } from '@/lib/products';

// react-native-purchases ships its own types; import lazily so a missing native
// module can't crash module evaluation in Expo Go.
type PurchasesModule = typeof import('react-native-purchases').default;
type PurchasesPackage = import('react-native-purchases').PurchasesPackage;

const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
const apiKey = Platform.select({ ios: IOS_KEY, android: ANDROID_KEY, default: undefined });

let purchases: PurchasesModule | null = null;
let configured = false;

/** Resolve the native module, or null if it isn't linked (e.g. Expo Go). */
function load(): PurchasesModule | null {
  if (purchases) return purchases;
  try {
    // Guarded require: the native module is absent in Expo Go, so a static
    // import would crash at module load.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    purchases = require('react-native-purchases').default as PurchasesModule;
    return purchases;
  } catch {
    return null;
  }
}

/** True when real purchases can run (native module present + API key set). */
export function isPurchasesAvailable(): boolean {
  return load() !== null && !!apiKey;
}

/**
 * Configure RevenueCat once and identify the buyer as the Supabase user, so the
 * webhook's `app_user_id` matches `auth.uid()`. Safe to call repeatedly.
 */
export async function ensurePurchasesConfigured(userId: string): Promise<boolean> {
  const p = load();
  if (!p || !apiKey) return false;
  try {
    if (!configured) {
      p.configure({ apiKey, appUserID: userId });
      configured = true;
    } else {
      // App user may have changed (sign out / in).
      await p.logIn(userId);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Stamp the household a purchase should credit onto the RevenueCat subscriber,
 * so the webhook can read it from `subscriber_attributes.active_household_id`.
 * Call this immediately before a purchase.
 */
export async function setActiveHousehold(householdId: string): Promise<void> {
  const p = load();
  if (!p) return;
  try {
    await p.setAttributes({ active_household_id: householdId });
  } catch {
    // Non-fatal; the purchase can still proceed, fulfillment just may not land.
  }
}

export type StoreProduct = { id: string; priceString: string };

/** Localized price strings for the shop, keyed by product id. Empty if unavailable. */
export async function getProducts(): Promise<Record<string, StoreProduct>> {
  const p = load();
  if (!p) return {};
  try {
    const offerings = await p.getOfferings();
    const packages = offerings.current?.availablePackages ?? [];
    const out: Record<string, StoreProduct> = {};
    for (const pkg of packages) {
      out[pkg.product.identifier] = {
        id: pkg.product.identifier,
        priceString: pkg.product.priceString,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export type PurchaseResult =
  | { status: 'success' }
  | { status: 'cancelled' }
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

async function purchaseProduct(productId: string): Promise<PurchaseResult> {
  const p = load();
  if (!p || !apiKey) return { status: 'unavailable' };
  try {
    const offerings = await p.getOfferings();
    const pkg: PurchasesPackage | undefined = offerings.current?.availablePackages.find(
      (x) => x.product.identifier === productId
    );
    if (!pkg) return { status: 'error', message: 'Product not found in the store.' };
    await p.purchasePackage(pkg);
    return { status: 'success' };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    if (err.userCancelled) return { status: 'cancelled' };
    return { status: 'error', message: err.message ?? 'Purchase failed.' };
  }
}

export function buySpins(): Promise<PurchaseResult> {
  return purchaseProduct(PRODUCTS.spins.id);
}

export function buyStreakRestore(): Promise<PurchaseResult> {
  return purchaseProduct(PRODUCTS.streakRestore.id);
}
