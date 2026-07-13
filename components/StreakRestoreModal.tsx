import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { dialogPop } from '@/lib/animations';

/**
 * Shown once when a player logs back in after losing a streak: a chance to buy
 * it back. The actual charge runs through the in-app purchase (StoreKit / Play
 * Billing) via the caller; this is just the prompt.
 */
export default function StreakRestoreModal({
  visible,
  streak,
  price,
  busy,
  disabled,
  onRestore,
  onClose,
}: {
  visible: boolean;
  streak: number;
  price: string;
  busy: boolean;
  /** True when purchases can't run here (e.g. Expo Go) — show, but disable buy. */
  disabled?: boolean;
  onRestore: () => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={reduceMotion ? undefined : dialogPop} style={styles.card}>
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons name="fire" size={34} color={colors.clay} />
          </View>
          <Text style={styles.kicker}>Streak lost</Text>
          <Text style={styles.title}>Your {streak}-day streak broke</Text>
          <Text style={styles.body}>
            Restore it now to pick up right where you left off — your {streak}-day
            streak keeps going.
          </Text>

          <Pressable
            style={[styles.primaryBtn, (busy || disabled) && styles.btnDisabled]}
            onPress={onRestore}
            disabled={busy || disabled}
          >
            {busy ? (
              <ActivityIndicator color={colors.onClay} />
            ) : (
              <>
                <MaterialCommunityIcons name="restore" size={18} color={colors.onClay} />
                <Text style={styles.primaryText}>Restore streak · {price}</Text>
              </>
            )}
          </Pressable>

          {disabled && (
            <Text style={styles.note}>
              Purchases need the full app build — not available in Expo Go.
            </Text>
          )}

          <Pressable style={styles.secondaryBtn} onPress={onClose} hitSlop={8} disabled={busy}>
            <Text style={styles.secondaryText}>No thanks</Text>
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
    backgroundColor: colors.clayTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  kicker: { ...type.overline, color: colors.clay },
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
    minHeight: 46,
  },
  btnDisabled: { opacity: 0.5 },
  primaryText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
  note: { ...type.caption, textAlign: 'center', color: colors.inkFaint, paddingHorizontal: space.sm },
  secondaryBtn: { paddingVertical: 6 },
  secondaryText: { ...type.caption, color: colors.inkSoft },
});
