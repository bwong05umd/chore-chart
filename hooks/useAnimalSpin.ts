import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import type { SpinReward } from '@/lib/rewards';

// ---------------------------------------------------------------------------
// useAnimalSpin — the animal wheel. Two modes (server-enforced in animal_spin):
//   * Welcome spin — a player who owns no animal yet gets one FREE spin on
//     first login to a house, drawing a "common" starter animal.
//   * Earned spin — every spin after that costs one banked spin, which
//     complete_chore grants each time the completion streak reaches a new
//     multiple of STREAK_PER_SPIN days, and draws a non-common animal.
// We read the banked balance + streak from the household streak row and whether
// the player owns any animal yet; the RPC is the source of truth.
// ---------------------------------------------------------------------------

/** Days of streak needed to earn one animal spin. Mirrors complete_chore. */
export const STREAK_PER_SPIN = 5;

export function useAnimalSpin() {
  const { user } = useAuth();
  const { householdId } = useHousehold();
  const uid = user?.id ?? '';

  const [loading, setLoading] = useState(true);
  const [spinsAvailable, setSpinsAvailable] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [ownsAnimal, setOwnsAnimal] = useState(true);

  // Loads streak/ownership and returns whether a spin is currently available, so
  // callers can act on fresh server state without waiting for a re-render.
  const load = useCallback(async (): Promise<boolean> => {
    if (!uid || !householdId) {
      setLoading(false);
      return false;
    }
    const [{ data: streak }, { count }] = await Promise.all([
      supabase
        .from('streaks')
        .select('current_streak, animal_spins_available')
        .eq('user_id', uid)
        .eq('household_id', householdId)
        .maybeSingle(),
      supabase
        .from('user_animals')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid),
    ]);
    const spins = streak?.animal_spins_available ?? 0;
    const owns = (count ?? 0) > 0;
    setSpinsAvailable(spins);
    setCurrentStreak(streak?.current_streak ?? 0);
    setOwnsAnimal(owns);
    setLoading(false);
    // Mirror canSpin: the free welcome spin (no animal yet) or a banked spin.
    return !owns || spins > 0;
  }, [uid, householdId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // The first spin (no animal owned) is free; afterward each spin spends a bank.
  const isFirstSpin = !ownsAnimal;

  /** Spin the animal wheel. Returns the award, or throws (e.g. none banked). */
  const spin = useCallback(async (): Promise<SpinReward> => {
    const wasFirst = isFirstSpin;
    const { data, error } = await supabase.rpc('animal_spin');
    if (error) throw new Error(error.message);
    if (!wasFirst) setSpinsAvailable((n) => Math.max(0, n - 1));
    setOwnsAnimal(true);
    return data as unknown as SpinReward;
  }, [isFirstSpin]);

  /** Fetch the live banked-spin count directly (and sync state). Used to poll
   *  for a purchased spin pack landing via the webhook. */
  const getSpins = useCallback(async (): Promise<number> => {
    if (!uid || !householdId) return 0;
    const { data } = await supabase
      .from('streaks')
      .select('animal_spins_available')
      .eq('user_id', uid)
      .eq('household_id', householdId)
      .maybeSingle();
    const n = data?.animal_spins_available ?? 0;
    setSpinsAvailable(n);
    return n;
  }, [uid, householdId]);

  const canSpin = isFirstSpin || spinsAvailable > 0;
  // Days completed toward the next banked spin (0 … STREAK_PER_SPIN - 1).
  const progress = currentStreak % STREAK_PER_SPIN;
  const daysToNextSpin = STREAK_PER_SPIN - progress;

  return {
    loading,
    canSpin,
    isFirstSpin,
    spinsAvailable,
    currentStreak,
    progress,
    daysToNextSpin,
    spin,
    getSpins,
    reload: load,
  };
}
