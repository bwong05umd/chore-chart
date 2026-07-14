import { useEffect, useState } from 'react';

import { useAccessorySpin } from '@/hooks/useAccessorySpin';
import { useAnimalSpin } from '@/hooks/useAnimalSpin';

// ---------------------------------------------------------------------------
// useSpinReminder — nudges a player who has a spin waiting (a free daily
// cosmetic spin and/or a banked animal spin) to head to the Rewards tab.
// To avoid bombarding people the instant they open the app, the prompt only
// surfaces after they've been in the app a short while (REMINDER_DELAY_MS), and
// at most once per app session.
// ---------------------------------------------------------------------------

/** How long the player must be in the app before the nudge can appear. */
const REMINDER_DELAY_MS = 90_000; // 1m 30s

// Module-level so the once-per-session guard survives screen remounts.
let shownThisSession = false;

export function useSpinReminder() {
  const accessory = useAccessorySpin();
  const animal = useAnimalSpin();
  const [visible, setVisible] = useState(false);

  const hasAccessory = accessory.canSpin;
  const hasAnimal = animal.canSpin;

  useEffect(() => {
    if (shownThisSession) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      if (shownThisSession) return;
      // Re-check availability against the server before nudging. This hook holds
      // its own spin instances, so a spin the player used elsewhere (e.g. on the
      // Rewards tab) since mount would otherwise leave a stale "spin ready" flag
      // and pop the prompt for a spin that's already been used.
      const [a, n] = await Promise.all([accessory.reload(), animal.reload()]);
      if (cancelled || shownThisSession) return;
      if (a || n) {
        shownThisSession = true;
        setVisible(true);
      }
    }, REMINDER_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [accessory.reload, animal.reload]);

  return {
    visible,
    hasAccessory,
    hasAnimal,
    dismiss: () => setVisible(false),
  };
}
