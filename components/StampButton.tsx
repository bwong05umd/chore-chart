import { ComponentProps, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, motion, radius } from '@/lib/theme';
import Stamp from './Stamp';

type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const WELL = 52;
const STAMP = 46;

/** Deterministic ±7° so every placed stamp looks hand-set but stays stable. */
function jitterAngle(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 1000) / 1000) * 2 * motion.stamp.rotationJitterDeg -
    motion.stamp.rotationJitterDeg;
}

export default function StampButton({
  choreId,
  icon,
  done,
  onComplete,
  onUndo,
  confirmComplete,
}: {
  choreId: string;
  icon: MCIName;
  done: boolean;
  onComplete: () => void;
  onUndo: () => void;
  /** Optional gate run before the stamp animation. Resolve false to abort. */
  confirmComplete?: () => Promise<boolean>;
}) {
  const reduceMotion = useReducedMotion();
  const restAngle = jitterAngle(choreId);

  const stampScale = useSharedValue(done ? 1 : 0);
  const stampRot = useSharedValue(done ? restAngle : 0);
  const pressScale = useSharedValue(1);
  const inkScale = useSharedValue(0);
  const inkOpacity = useSharedValue(0);

  // Keep visuals correct if `done` changes from outside a press (e.g. undo
  // elsewhere, or initial done state hydrating).
  useEffect(() => {
    if (done) {
      stampScale.value = 1;
      stampRot.value = restAngle;
    } else {
      stampScale.value = 0;
      stampRot.value = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const complete = async () => {
    if (confirmComplete) {
      const ok = await confirmComplete();
      if (!ok) return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (reduceMotion) {
      stampRot.value = 0;
      stampScale.value = withTiming(1, { duration: motion.duration.fast });
      onComplete();
      return;
    }

    // Well press-in/out
    pressScale.value = withSequence(
      withTiming(0.92, { duration: 90 }),
      withSpring(1, motion.spring.gentle)
    );
    // Stamp lands with overshoot + hand-placed rotation
    stampScale.value = withSequence(
      withTiming(0.6, { duration: 1 }),
      withSpring(1, motion.spring.stamp)
    );
    stampRot.value = withSpring(restAngle, motion.spring.stamp);
    // Ink bleed
    inkScale.value = 0;
    inkOpacity.value = 0.5;
    inkScale.value = withTiming(motion.stamp.inkBleedTo, {
      duration: 480,
      easing: Easing.out(Easing.quad),
    });
    inkOpacity.value = withTiming(0, { duration: 480, easing: Easing.out(Easing.quad) });

    // Flip state now so the meter ticks and the card re-sorts.
    onComplete();
  };

  const undo = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (reduceMotion) {
      stampScale.value = withTiming(0, { duration: motion.duration.fast }, (f) => {
        if (f) runOnJS(onUndo)();
      });
      return;
    }
    // Peel: rotate off and shrink, then drop back to pending.
    stampRot.value = withTiming(restAngle - 18, { duration: 180 });
    stampScale.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }, (f) => {
      if (f) runOnJS(onUndo)();
    });
  };

  const wellStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressScale.value }] }));
  const stampStyle = useAnimatedStyle(() => ({
    transform: [{ scale: stampScale.value }, { rotate: `${stampRot.value}deg` }],
  }));
  const inkStyle = useAnimatedStyle(() => ({
    opacity: inkOpacity.value,
    transform: [{ scale: inkScale.value }],
  }));

  return (
    <Pressable
      onPress={done ? undefined : complete}
      onLongPress={done ? undo : undefined}
      delayLongPress={280}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={done ? 'Completed — long-press to undo' : 'Mark complete'}
      accessibilityState={{ checked: done }}
    >
      <Animated.View style={[styles.well, wellStyle, done && styles.wellDone]}>
        {/* ink bleed ring */}
        <Animated.View style={[styles.ink, inkStyle]} />

        {/* empty-well affordance */}
        {!done && (
          <View style={styles.empty}>
            <MaterialCommunityIcons name={icon} size={STAMP * 0.4} color={colors.inkFaint} />
          </View>
        )}

        {/* the stamp itself */}
        <Animated.View style={[styles.stampWrap, stampStyle]} pointerEvents="none">
          <Stamp icon={icon} size={STAMP} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  well: {
    width: WELL,
    height: WELL,
    borderRadius: radius.md,
    backgroundColor: colors.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.line,
    borderStyle: 'dashed',
    overflow: 'visible',
  },
  wellDone: {
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  empty: { position: 'absolute', opacity: 0.7 },
  ink: {
    position: 'absolute',
    width: STAMP,
    height: STAMP,
    borderRadius: STAMP / 2,
    backgroundColor: colors.clayTint,
  },
  stampWrap: { position: 'absolute' },
});
