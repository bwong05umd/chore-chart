import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { dialogPop } from '@/lib/animations';

/**
 * A gentle nudge shown on the Chart when the player has a spin waiting. Surfaces
 * after they've settled into the app (see useSpinReminder) so it doesn't greet
 * them the instant they open it. "Spin now" routes to the Rewards tab.
 */
export default function SpinReminderModal({
  visible,
  hasAccessory,
  hasAnimal,
  onSpin,
  onClose,
}: {
  visible: boolean;
  hasAccessory: boolean;
  hasAnimal: boolean;
  onSpin: () => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const both = hasAccessory && hasAnimal;
  const body = both
    ? 'You have a cosmetic spin and an animal spin waiting. Give the wheel a whirl!'
    : hasAnimal
      ? 'You earned an animal spin. Head to the wheel to meet a new friend!'
      : 'Your free daily spin is ready. Give the wheel a whirl!';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={reduceMotion ? undefined : dialogPop} style={styles.card}>
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons name="ferris-wheel" size={34} color={colors.marigold} />
          </View>
          <Text style={styles.kicker}>Spin ready</Text>
          <Text style={styles.title}>A spin is waiting!</Text>
          <Text style={styles.body}>{body}</Text>

          <Pressable style={styles.primaryBtn} onPress={onSpin}>
            <MaterialCommunityIcons name="star-four-points" size={18} color={colors.onClay} />
            <Text style={styles.primaryText}>Spin now</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={onClose} hitSlop={8}>
            <Text style={styles.secondaryText}>Maybe later</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(46, 42, 35, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.xl,
    alignItems: 'center',
    gap: space.sm,
    ...shadow.raised,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.marigoldTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  kicker: { ...type.overline, color: colors.marigold },
  title: { ...type.h1, textAlign: 'center' },
  body: { ...type.caption, textAlign: 'center', lineHeight: 18, paddingHorizontal: space.sm },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.clay,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    marginTop: space.sm,
    alignSelf: 'stretch',
  },
  primaryText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
  secondaryBtn: { paddingVertical: 6 },
  secondaryText: { ...type.caption, color: colors.inkSoft },
});
