import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/lib/theme';

/**
 * An attention dot with a radar "ping": a solid core ringed in paper with a
 * halo that expands and fades on a loop, so it catches the eye without
 * shouting. Honors reduced-motion (falls back to a static, slightly larger
 * core). Size / color are configurable for the tab bar and inline toggles.
 */
type Props = {
  size?: number;
  color?: string;
  /** Ring around the core so it reads against a busy background. */
  ringColor?: string;
};

export default function PulseDot({
  size = 10,
  color = colors.clay,
  ringColor = colors.paperRaised,
}: Props) {
  const pulse = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.out(Easing.ease) }),
      -1,
      false
    );
  }, [reduceMotion, pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 2 }],
  }));

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {!reduceMotion && (
        <Animated.View
          style={[
            { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
            styles.halo,
            haloStyle,
          ]}
        />
      )}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          borderWidth: 1.5,
          borderColor: ringColor,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
});
