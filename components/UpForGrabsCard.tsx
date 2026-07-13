import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, motion, radius, space, type } from '@/lib/theme';
import { choreIcon } from '@/lib/choreIcons';
import type { ClaimableView } from '@/hooks/useChoreChart';

export default function UpForGrabsCard({
  chore,
  onClaim,
}: {
  chore: ClaimableView;
  onClaim: (id: string) => void;
}) {
  const scale = useSharedValue(1);
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const claim = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClaim(chore.id);
  };

  return (
    <Animated.View layout={LinearTransition.duration(320)} style={styles.card}>
      <View style={styles.iconChip}>
        <MaterialCommunityIcons name={choreIcon(chore.icon)} size={20} color={colors.inkSoft} />
      </View>

      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {chore.title}
        </Text>
        <Text style={styles.cadence}>
          {chore.cadence === 'daily' ? 'Daily' : 'Weekly'} · open to anyone
        </Text>
      </View>

      <Pressable
        onPress={claim}
        onPressIn={() => (scale.value = withTiming(0.94, { duration: 80 }))}
        onPressOut={() => (scale.value = withSpring(1, motion.spring.gentle))}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Claim ${chore.title}`}
      >
        <Animated.View style={[styles.claimBtn, btnStyle]}>
          <MaterialCommunityIcons name="hand-back-right-outline" size={15} color={colors.onClay} />
          <Text style={styles.claimText}>I&apos;ll do this</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.paperSunken,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
  },
  iconChip: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1 },
  title: { ...type.bodyStrong, fontSize: 15 },
  cadence: { ...type.caption, marginTop: 1 },
  claimBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.clay,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  claimText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
});
