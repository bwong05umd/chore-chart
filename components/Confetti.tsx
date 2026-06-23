import { forwardRef, useImperativeHandle, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/lib/theme';

export interface ConfettiHandle {
  burst: () => void;
}

const PALETTE = [colors.clay, colors.pine, colors.marigold, colors.clayDeep];

type BitParams = {
  angle: number; // radians, biased upward
  dist: number;
  rot: number;
  color: string;
  w: number;
  h: number;
};

function Bit({ p, params }: { p: SharedValue<number>; params: BitParams }) {
  const style = useAnimatedStyle(() => {
    const t = p.value;
    const x = Math.cos(params.angle) * params.dist * t;
    // upward launch then gravity pulls the bit back down
    const y = Math.sin(params.angle) * params.dist * t + t * t * 46;
    const opacity = t < 0.12 ? t / 0.12 : 1 - Math.max(0, (t - 0.55) / 0.45);
    return {
      opacity,
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: `${params.rot * t}deg` },
        { scale: 0.6 + t * 0.6 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.bit,
        { width: params.w, height: params.h, backgroundColor: params.color },
        style,
      ]}
    />
  );
}

/**
 * A small upward puff of paper-bit confetti, triggered imperatively via
 * `ref.current.burst()`. Sits centered in its parent; pointerEvents none.
 */
const Confetti = forwardRef<ConfettiHandle, { count?: number }>(
  ({ count = 6 }, ref) => {
    const p = useSharedValue(0);

    const bits = useMemo<BitParams[]>(
      () =>
        Array.from({ length: count }).map((_, i) => {
          // spread mostly upward: -150° .. -30°
          const spread = (-150 + (i / Math.max(1, count - 1)) * 120) * (Math.PI / 180);
          const jitter = (Math.random() * 2 - 1) * 0.25;
          return {
            angle: spread + jitter,
            dist: 38 + Math.random() * 46,
            rot: (Math.random() * 2 - 1) * 320,
            color: PALETTE[i % PALETTE.length],
            w: 5 + Math.random() * 4,
            h: 8 + Math.random() * 5,
          };
        }),
      [count]
    );

    useImperativeHandle(ref, () => ({
      burst() {
        p.value = 0;
        p.value = withTiming(
          1,
          { duration: 640, easing: Easing.out(Easing.quad) },
          (finished) => {
            if (finished) p.value = 0;
          }
        );
      },
    }));

    return (
      <View pointerEvents="none" style={styles.root}>
        {bits.map((params, i) => (
          <Bit key={i} p={p} params={params} />
        ))}
      </View>
    );
  }
);

Confetti.displayName = 'Confetti';
export default Confetti;

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bit: { position: 'absolute', borderRadius: 1.5 },
});
