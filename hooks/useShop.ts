import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { PRODUCTS } from '@/lib/products';
import {
  buySpins,
  buyStreakRestore,
  ensurePurchasesConfigured,
  getProducts,
  isPurchasesAvailable,
  setActiveHousehold,
  type PurchaseResult,
} from '@/lib/purchases';

// ---------------------------------------------------------------------------
// useShop — drives the in-app purchase UI (buy spins, restore streak).
//
// The store transaction is owned by RevenueCat; the spins/restore are granted
// server-side by the webhook a moment later. So on a successful purchase we
// re-fetch the relevant server state a few times until the grant lands, then
// fire onFulfilled so the caller can refresh its view.
// ---------------------------------------------------------------------------

/** How long to wait between server re-checks after a purchase clears. */
const POLL_INTERVAL_MS = 1500;
const POLL_ATTEMPTS = 6; // ~9s for the webhook to fulfill

export type ShopPrices = Record<string, string>; // product id -> localized price

export function useShop() {
  const { user } = useAuth();
  const { householdId } = useHousehold();

  const available = isPurchasesAvailable();
  const [prices, setPrices] = useState<ShopPrices>({});
  const [purchasing, setPurchasing] = useState<string | null>(null); // product id in flight

  // Configure RevenueCat once we know who the buyer is, then load store prices.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user || !available) return;
      const ok = await ensurePurchasesConfigured(user.id);
      if (!ok || cancelled) return;
      const products = await getProducts();
      if (cancelled) return;
      const next: ShopPrices = {};
      for (const [id, p] of Object.entries(products)) next[id] = p.priceString;
      setPrices(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, available]);

  const priceFor = useCallback(
    (productId: string, fallback: string) => prices[productId] ?? fallback,
    [prices]
  );

  // Run a purchase, then poll `confirm` until it reports the grant landed.
  const run = useCallback(
    async (
      productId: string,
      purchase: () => Promise<PurchaseResult>,
      confirm: () => Promise<boolean>
    ): Promise<PurchaseResult> => {
      if (purchasing) return { status: 'error', message: 'A purchase is already in progress.' };
      if (householdId) await setActiveHousehold(householdId);
      setPurchasing(productId);
      try {
        const result = await purchase();
        if (result.status === 'success') {
          for (let i = 0; i < POLL_ATTEMPTS; i++) {
            if (await confirm()) break;
            await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
          }
        }
        return result;
      } finally {
        setPurchasing(null);
      }
    },
    [purchasing, householdId]
  );

  return {
    available,
    purchasing,
    spinsPrice: priceFor(PRODUCTS.spins.id, PRODUCTS.spins.fallbackPrice),
    restorePrice: priceFor(PRODUCTS.streakRestore.id, PRODUCTS.streakRestore.fallbackPrice),
    /** Buy 5 spins. `confirm` should resolve true once the new spins are visible. */
    buySpins: (confirm: () => Promise<boolean>) => run(PRODUCTS.spins.id, buySpins, confirm),
    /** Buy a streak restore. `confirm` should resolve true once the streak is restored. */
    buyStreakRestore: (confirm: () => Promise<boolean>) =>
      run(PRODUCTS.streakRestore.id, buyStreakRestore, confirm),
  };
}
