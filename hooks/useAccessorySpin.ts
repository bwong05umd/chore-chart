import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { SpinReward } from '@/lib/rewards';

// ---------------------------------------------------------------------------
// useAccessorySpin — the cosmetics wheel. One free spin per rolling 24 hours,
// measured from the player's last claim (not the calendar day) and enforced
// server-side by accessory_spin, which rejects an early call with 'spin on
// cooldown'. Spins do NOT stack: there's no counter, just "are you past the
// 24h cooldown", so an unclaimed day is simply forfeited. The player's first
// animal is earned via the welcome spin on the animal wheel (see useAnimalSpin).
// ---------------------------------------------------------------------------

/** One free accessory spin per rolling 24 hours. */
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function useAccessorySpin() {
  const { user } = useAuth();
  const uid = user?.id ?? '';

  const [loading, setLoading] = useState(true);
  const [lastSpinAt, setLastSpinAt] = useState<Date | null>(null);

  // Loads the latest claim and returns whether a spin is currently available, so
  // callers can act on fresh server state without waiting for a re-render.
  const load = useCallback(async (): Promise<boolean> => {
    if (!uid) return false;
    // The most recent claim drives the 24h cooldown (server-enforced too).
    const { data } = await supabase
      .from('spin_history')
      .select('spun_at')
      .eq('user_id', uid)
      .order('spun_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const last = data?.spun_at ? new Date(data.spun_at) : null;
    setLastSpinAt(last);
    setLoading(false);
    const next = last ? new Date(last.getTime() + COOLDOWN_MS) : new Date(0);
    return next.getTime() <= Date.now();
  }, [uid]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  /** Spend the accessory spin. Returns the award, or throws if on cooldown. */
  const spin = useCallback(async (): Promise<SpinReward> => {
    const { data, error } = await supabase.rpc('accessory_spin');
    if (error) {
      // Likely raced the cooldown — refresh so the countdown reflects reality.
      load();
      throw new Error(error.message);
    }
    setLastSpinAt(new Date());
    return data as unknown as SpinReward;
  }, [load]);

  // When the next free spin unlocks; in the past (epoch) when never spun.
  const nextSpinAt = lastSpinAt
    ? new Date(lastSpinAt.getTime() + COOLDOWN_MS)
    : new Date(0);
  const canSpin = !loading && nextSpinAt.getTime() <= Date.now();

  return { loading, canSpin, spin, nextSpinAt, reload: load };
}
