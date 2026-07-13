import { useCallback } from 'react';

import { supabase } from '@/lib/supabase';

// ---------------------------------------------------------------------------
// useDevTools — TEMPORARY test helpers for the reward/streak loop. Each call
// wraps a dev-only SECURITY DEFINER RPC (see migration 16) that bypasses the
// real server-side limits so spinning and streaks can be exercised without
// waiting on real time or grinding chores. Consumed only by the __DEV__-gated
// DevPanel. Remove this hook, the panel, and the migration before production.
// ---------------------------------------------------------------------------

export function useDevTools() {
  // Make the daily accessory wheel spinnable again right now.
  const resetAccessorySpin = useCallback(async () => {
    const { error } = await supabase.rpc('dev_reset_accessory_spin');
    if (error) throw new Error(error.message);
  }, []);

  // Bank `count` animal spins without needing a real streak milestone.
  const grantAnimalSpins = useCallback(async (count = 1) => {
    const { error } = await supabase.rpc('dev_grant_animal_spins', { p_count: count });
    if (error) throw new Error(error.message);
  }, []);

  // Force the current streak to an exact value, anchored at today.
  const setStreak = useCallback(async (streak: number) => {
    const { error } = await supabase.rpc('dev_set_streak', { p_streak: streak });
    if (error) throw new Error(error.message);
  }, []);

  // Clear all won animals/cosmetics so both wheel pools refill (keeps starter).
  const resetRewards = useCallback(async () => {
    const { error } = await supabase.rpc('dev_reset_rewards');
    if (error) throw new Error(error.message);
  }, []);

  return { resetAccessorySpin, grantAnimalSpins, setStreak, resetRewards };
}
