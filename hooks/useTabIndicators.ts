import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'expo-router';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { periodStartFor } from '@/lib/period';
import type { Cadence } from '@/types';

// ---------------------------------------------------------------------------
// useTabIndicators — drives the little dot badges on the bottom tab bar.
//   * choresPending — I have an active chore assigned to me that isn't yet done
//     for its current period ("chores you still need to do").
//   * spinAvailable — the Rewards wheel has something to give right now: a
//     banked animal spin, the free welcome spin (no animal owned yet), or the
//     accessory wheel past its 24h cooldown. Mirrors useAnimalSpin /
//     useAccessorySpin so the badge agrees with the Rewards screen.
// Refetched on every navigation (pathname change) so the dots stay in step as
// the player completes chores or spins without a heavy shared store.
// ---------------------------------------------------------------------------

/** One free accessory spin per rolling 24 hours (mirrors useAccessorySpin). */
const ACCESSORY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function useTabIndicators() {
  const { user } = useAuth();
  const { householdId } = useHousehold();
  const uid = user?.id ?? '';
  const pathname = usePathname();

  const [choresPending, setChoresPending] = useState(false);
  const [spinAvailable, setSpinAvailable] = useState(false);

  const load = useCallback(async () => {
    if (!uid || !householdId) return;

    // -- Chores I still owe: mine, active, not yet done this period ---------
    const { data: chores } = await supabase
      .from('chores')
      .select('id, cadence')
      .eq('household_id', householdId)
      .eq('is_active', true)
      .eq('current_assignee', uid);

    let pending = false;
    const mine = (chores ?? []) as { id: string; cadence: Cadence }[];
    if (mine.length > 0) {
      const periods = Array.from(new Set(mine.map((c) => periodStartFor(c.cadence))));
      const { data: comps } = await supabase
        .from('chore_completions')
        .select('chore_id, period_start')
        .eq('household_id', householdId)
        .in('period_start', periods);
      const done = new Set((comps ?? []).map((c) => `${c.chore_id}|${c.period_start}`));
      pending = mine.some((c) => !done.has(`${c.id}|${periodStartFor(c.cadence)}`));
    }
    setChoresPending(pending);

    // -- A spin is waiting: banked / welcome (animal) or off cooldown (accessory)
    const [{ data: streak }, { count: animalCount }, { data: lastSpin }] = await Promise.all([
      supabase
        .from('streaks')
        .select('animal_spins_available')
        .eq('user_id', uid)
        .eq('household_id', householdId)
        .maybeSingle(),
      supabase
        .from('user_animals')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid),
      supabase
        .from('spin_history')
        .select('spun_at')
        .eq('user_id', uid)
        .order('spun_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const banked = streak?.animal_spins_available ?? 0;
    const ownsAnimal = (animalCount ?? 0) > 0;
    const accessoryReady =
      !lastSpin?.spun_at ||
      new Date(lastSpin.spun_at).getTime() + ACCESSORY_COOLDOWN_MS <= Date.now();
    setSpinAvailable(banked > 0 || !ownsAnimal || accessoryReady);
  }, [uid, householdId]);

  useEffect(() => {
    load();
    // pathname in deps so the dots refresh each time the user navigates.
  }, [load, pathname]);

  return { choresPending, spinAvailable };
}
