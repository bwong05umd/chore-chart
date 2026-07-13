import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';

// ---------------------------------------------------------------------------
// useStreakRestore — reads whether the player has a broken streak that a paid
// restore could recover (streak_restore_status RPC), and tracks a once-per-loss
// "dismissed" flag so the login prompt doesn't nag after they wave it off.
//
// The restore itself is fulfilled server-side by the webhook after purchase;
// this hook only reads status and exposes a refetch the purchase flow polls.
// ---------------------------------------------------------------------------

type Status = { restorable: boolean; streak: number; since: string | null };

const EMPTY: Status = { restorable: false, streak: 0, since: null };

/** AsyncStorage key for the loss the player last dismissed, per household. */
function dismissKey(householdId: string) {
  return `streakRestoreDismissed:${householdId}`;
}

export function useStreakRestore() {
  const { user } = useAuth();
  const { householdId } = useHousehold();
  const uid = user?.id ?? '';

  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>(EMPTY);
  const [dismissedSince, setDismissedSince] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!uid || !householdId) {
      setStatus(EMPTY);
      setLoading(false);
      return;
    }
    const [{ data }, dismissed] = await Promise.all([
      supabase.rpc('streak_restore_status', { p_household_id: householdId }),
      AsyncStorage.getItem(dismissKey(householdId)),
    ]);
    setStatus((data as unknown as Status) ?? EMPTY);
    setDismissedSince(dismissed);
    setLoading(false);
  }, [uid, householdId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Re-read status; returns true once the streak is no longer restorable, i.e.
  // the purchase's server-side restore has landed. Used to poll after buying.
  const confirmRestored = useCallback(async (): Promise<boolean> => {
    if (!householdId) return true;
    const { data } = await supabase.rpc('streak_restore_status', {
      p_household_id: householdId,
    });
    const next = (data as unknown as Status) ?? EMPTY;
    setStatus(next);
    return !next.restorable;
  }, [householdId]);

  // Suppress the login prompt for this specific loss (until a new one occurs).
  const dismiss = useCallback(async () => {
    if (householdId && status.since) {
      await AsyncStorage.setItem(dismissKey(householdId), status.since);
      setDismissedSince(status.since);
    }
  }, [householdId, status.since]);

  // Show the login prompt only for a restorable loss the player hasn't waved off.
  const shouldPrompt =
    status.restorable && status.since != null && status.since !== dismissedSince;

  return {
    loading,
    restorable: status.restorable,
    streak: status.streak,
    shouldPrompt,
    reload: load,
    confirmRestored,
    dismiss,
  };
}
