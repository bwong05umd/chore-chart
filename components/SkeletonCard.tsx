import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, shadow, space } from '@/lib/theme';

/**
 * Loading placeholder shaped like a resting ChoreCard, so screens keep their
 * final silhouette while data loads instead of collapsing to a spinner. A
 * single gentle opacity pulse runs on the UI thread; it holds still under
 * reduce-motion. Pass `height` for a plain block (e.g. the Rewards closet).
 */
export default function SkeletonCard({ height }: { height?: number }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 0.8;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.55, { duration: 850, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    return () => cancelAnimation(pulse);
  }, [reduceMotion, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (height !== undefined) {
    return <Animated.View style={[styles.card, { height }, pulseStyle]} />;
  }

  return (
    <Animated.View style={[styles.card, styles.row, pulseStyle]}>
      <View style={styles.chip} />
      <View style={styles.lines}>
        <View style={[styles.bar, styles.barWide]} />
        <View style={[styles.bar, styles.barThin]} />
      </View>
      <View style={styles.well} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
    ...shadow.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chip: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperSunken,
  },
  lines: { flex: 1, gap: space.sm },
  bar: { borderRadius: radius.pill, backgroundColor: colors.paperSunken },
  barWide: { height: 13, width: '62%' },
  barThin: { height: 10, width: '84%' },
  well: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.paperSunken,
  },
});
