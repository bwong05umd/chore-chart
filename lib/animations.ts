import { withSpring, withTiming } from 'react-native-reanimated';
import type { EntryAnimationsValues, LayoutAnimation } from 'react-native-reanimated';

import { motion } from './theme';

/**
 * Entrance for dialog cards: a quiet fade while spring-settling from 94%
 * scale. Pair with <Modal animationType="fade"> — the backdrop fades, the card
 * pops. Runs on the UI thread; callers gate it behind useReducedMotion().
 */
export function dialogPop(_values: EntryAnimationsValues): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.94 }] },
    animations: {
      opacity: withTiming(1, { duration: motion.duration.fast }),
      transform: [{ scale: withSpring(1, motion.spring.gentle) }],
    },
  };
}
