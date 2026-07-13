import { useEffect, useRef, useState } from 'react';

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

  // Read the latest availability from inside the (single, fixed) timer without
  // resetting it each time a spin count loads in.
  const availableRef = useRef({ hasAccessory, hasAnimal });
  availableRef.current = { hasAccessory, hasAnimal };

  useEffect(() => {
    if (shownThisSession) return;
    const t = setTimeout(() => {
      const { hasAccessory: a, hasAnimal: n } = availableRef.current;
      if (!shownThisSession && (a || n)) {
        shownThisSession = true;
        setVisible(true);
      }
    }, REMINDER_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  return {
    visible,
    hasAccessory,
    hasAnimal,
    dismiss: () => setVisible(false),
  };
}
