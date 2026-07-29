import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { colors, motion, radius, shadow, space, type } from '@/lib/theme';
import { choreIcon } from '@/lib/choreIcons';
import { statusLabel } from '@/lib/choreStatus';
import { useConfirmCompletion } from '@/lib/confirmCompletion';
import type { ChoreView } from '@/hooks/useChoreChart';
import Confetti, { ConfettiHandle } from './Confetti';
import StampButton from './StampButton';
import StatusPip from './StatusPip';

export default function ChoreCard({
  chore,
  onComplete,
  onUndo,
  onReassign,
}: {
  chore: ChoreView;
  onComplete: (id: string) => void;
  onUndo: (id: string) => void;
  onReassign: (chore: ChoreView) => void;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const confetti = useRef<ConfettiHandle>(null);
  const { confirm } = useConfirmCompletion();
  const done = chore.status === 'done';

  // A quick celebratory pop on the whole card the moment it's stamped done.
  const pop = useSharedValue(0);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pop.value * 0.035 }] }));

  const handleComplete = () => {
    if (!reduceMotion) {
      confetti.current?.burst();
      pop.value = 0;
      pop.value = withSequence(
        withTiming(1, { duration: 130, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 280, easing: Easing.inOut(Easing.quad) })
      );
    }
    onComplete(chore.id);
  };

  return (
    <Animated.View
      layout={LinearTransition.duration(320)}
      // When a done card is dropped from the live list (after its linger), it
      // fades out toward the Finished tab. Skipped under reduce-motion.
      exiting={reduceMotion ? undefined : FadeOut.duration(300)}
      style={[styles.card, done && styles.cardDone, popStyle]}
    >
      {/* paper top-edge highlight */}
      <View style={styles.highlight} pointerEvents="none" />
      {/* left accent bar marks a completed chore at a glance */}
      {done && <View style={styles.accentBar} pointerEvents="none" />}

      <View style={styles.left}>
        <View style={[styles.iconChip, done && styles.iconChipDone]}>
          <MaterialCommunityIcons name={choreIcon(chore.icon)} size={22} color={colors.ink} />
        </View>
      </View>

      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {chore.title}
        </Text>

        {done ? (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(200)}
            style={styles.donePill}
          >
            <MaterialCommunityIcons name="check-circle" size={15} color={colors.pine} />
            <Text style={styles.doneText}>Done</Text>
            {chore.completedByName && (
              <Text style={styles.doneBy}>· {chore.completedByName}</Text>
            )}
          </Animated.View>
        ) : (
          <>
            <View style={styles.metaRow}>
              <View style={styles.cadenceChip}>
                <Text style={styles.cadenceText}>
                  {chore.cadence === 'daily' ? 'Daily' : 'Weekly'}
                </Text>
              </View>

              <StatusPip status={chore.status} size={12} />

              <Pressable
                onPress={() => onReassign(chore)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Owner ${chore.ownerName ?? 'unassigned'}. Tap to reassign.`}
              >
                <Text style={[styles.owner, chore.ownerIsMe && styles.ownerMe]}>
                  {chore.ownerName ?? 'Unassigned'}
                </Text>
              </Pressable>

              <Text style={styles.statusLabel}>· {statusLabel(chore.status)}</Text>
            </View>

            {/* The handover line doubles as the way into the rota — tapping it
                opens the full schedule for this chore. */}
            {chore.nextOwnerName && (
              <Pressable
                onPress={() => router.push(`/rota?chore=${chore.id}`)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Next ${
                  chore.cadence === 'daily' ? 'day' : 'week'
                }: ${chore.nextOwnerName}. Tap to see the rota.`}
                style={styles.nextRow}
              >
                <Text style={styles.next}>
                  Next {chore.cadence === 'daily' ? 'day' : 'week'}: {chore.nextOwnerName}
                </Text>
                <MaterialCommunityIcons name="chevron-right" size={15} color={colors.inkFaint} />
              </Pressable>
            )}
          </>
        )}
      </View>

      <View style={styles.stampArea}>
        <Confetti ref={confetti} count={motion.stamp.confettiCount} />
        <StampButton
          choreId={chore.id}
          icon={choreIcon(chore.icon)}
          done={done}
          onComplete={handleComplete}
          onUndo={() => onUndo(chore.id)}
          confirmComplete={() => confirm(chore.title)}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow.card,
    overflow: 'hidden',
  },
  cardDone: { backgroundColor: colors.pineTint, borderColor: colors.pine },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.highlight,
    opacity: 0.4,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: colors.pine,
  },
  left: {},
  iconChip: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChipDone: { backgroundColor: colors.paperRaised },
  middle: { flex: 1, gap: 5 },
  title: { ...type.h2, fontSize: 18, lineHeight: 22 },
  donePill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  doneText: { ...type.label, color: colors.pine, fontFamily: type.bodyStrong.fontFamily },
  doneBy: { ...type.label, color: colors.pineDeep },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  cadenceChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.paperSunken,
  },
  cadenceText: { ...type.caption, fontSize: 11, color: colors.inkSoft },
  owner: {
    ...type.label,
    borderBottomWidth: 1,
    borderBottomColor: colors.inkFaint,
    borderStyle: 'dotted',
  },
  ownerMe: { color: colors.clay, borderBottomColor: colors.clay },
  statusLabel: { ...type.caption },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 1, alignSelf: 'flex-start' },
  next: { ...type.caption, color: colors.inkSoft },
  stampArea: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
