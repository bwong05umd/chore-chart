import { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, motion, radius, shadow, space, type } from '@/lib/theme';
import type { MeterMood } from '@/types';

const MOOD: Record<MeterMood, { color: string; label: string; icon: string }> = {
  thriving: { color: colors.pine, label: 'Thriving', icon: 'home-heart' },
  content: { color: colors.pineSoft, label: 'Content', icon: 'home-outline' },
  wilting: { color: colors.clay, label: 'Wilting', icon: 'home-alert-outline' },
};

export default function HouseMeter({
  value,
  mood,
  houseName,
}: {
  value: number;
  mood: MeterMood;
  houseName: string;
}) {
  const reduceMotion = useReducedMotion();
  const [trackW, setTrackW] = useState(0);
  const fill = useSharedValue(value);
  const breathe = useSharedValue(0);

  useEffect(() => {
    fill.value = reduceMotion
      ? withTiming(value, { duration: motion.duration.fast })
      : withSpring(value, motion.spring.meter);
  }, [value, reduceMotion, fill]);

  useEffect(() => {
    if (reduceMotion) return;
    breathe.value = withRepeat(
      withTiming(1, { duration: motion.idle.breatheMs, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [reduceMotion, breathe]);

  const fillStyle = useAnimatedStyle(() => ({
    width: (fill.value / 100) * trackW,
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathe.value * motion.idle.breatheScale * 2 }],
  }));

  const m = MOOD[mood];

  const onTrackLayout = (e: LayoutChangeEvent) => setTrackW(e.nativeEvent.layout.width);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Animated.View style={iconStyle}>
          <MaterialCommunityIcons name={m.icon as never} size={26} color={m.color} />
        </Animated.View>
        <View style={styles.labels}>
          <Text style={styles.house} numberOfLines={1}>
            {houseName}
          </Text>
          <Text style={[styles.mood, { color: m.color }]}>House mood · {m.label}</Text>
        </View>
        <Text style={[styles.value, { color: m.color }]}>{Math.round(value)}</Text>
      </View>

      <View style={styles.track} onLayout={onTrackLayout}>
        <Animated.View style={[styles.fill, { backgroundColor: m.color }, fillStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: space.lg,
    ...shadow.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  labels: { flex: 1 },
  house: { ...type.h2 },
  mood: { ...type.caption, marginTop: 1 },
  value: { ...type.display, fontSize: 28, lineHeight: 32, fontVariant: ['tabular-nums'] },
  track: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.paperSunken,
    marginTop: space.md,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill, minWidth: 10 },
});
