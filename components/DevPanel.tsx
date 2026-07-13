import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, space, type } from '@/lib/theme';
import { useDevTools } from '@/hooks/useDevTools';

// ---------------------------------------------------------------------------
// DevPanel — TEMPORARY on-screen controls for exercising the reward/streak loop
// without waiting on real time. Render it only behind `__DEV__`. It bypasses the
// real server-side limits via the dev RPCs (see hooks/useDevTools). Remove this,
// the hook, and the migration before shipping.
// ---------------------------------------------------------------------------

type Props = {
  /** Current streak, so the +1/-1 buttons can step from it. */
  currentStreak: number;
  /** Called after any dev action succeeds, so the screen can reload its data. */
  onApplied: () => void;
};

export default function DevPanel({ currentStreak, onApplied }: Props) {
  const { resetAccessorySpin, grantAnimalSpins, setStreak, resetRewards } = useDevTools();
  const [busy, setBusy] = useState(false);

  // Run a dev action, then refresh the screen. Surfaces any error in an alert.
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      onApplied();
    } catch (e) {
      Alert.alert('Dev action failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const onResetRewards = () =>
    Alert.alert(
      'Reset all rewards?',
      'Removes every won animal and cosmetic (keeps the starter) so both wheels can draw again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: () => run(resetRewards) },
      ]
    );

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <MaterialCommunityIcons name="flask-outline" size={16} color={colors.inkSoft} />
        <Text style={styles.title}>Dev Tools</Text>
        <Text style={styles.badge}>__DEV__</Text>
      </View>
      <Text style={styles.hint}>Bypasses the real spin/streak limits. Remove before release.</Text>

      <Text style={styles.group}>Spins</Text>
      <View style={styles.row}>
        <Btn icon="refresh" label="Reset daily spin" disabled={busy} onPress={() => run(resetAccessorySpin)} />
        <Btn icon="paw" label="+1 animal spin" disabled={busy} onPress={() => run(() => grantAnimalSpins(1))} />
      </View>

      <Text style={styles.group}>Streak · now {currentStreak}</Text>
      <View style={styles.row}>
        <Btn icon="minus" label="−1" disabled={busy} onPress={() => run(() => setStreak(currentStreak - 1))} />
        <Btn icon="plus" label="+1" disabled={busy} onPress={() => run(() => setStreak(currentStreak + 1))} />
        <Btn icon="numeric-4-box-outline" label="Set 4" disabled={busy} onPress={() => run(() => setStreak(4))} />
        <Btn icon="restart" label="Set 0" disabled={busy} onPress={() => run(() => setStreak(0))} />
      </View>

      <Text style={styles.group}>Reset</Text>
      <View style={styles.row}>
        <Btn icon="delete-sweep-outline" label="Reset all rewards" disabled={busy} onPress={onResetRewards} />
      </View>
    </View>
  );
}

function Btn({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.btn, disabled && styles.btnDisabled]} onPress={onPress} disabled={disabled}>
      <MaterialCommunityIcons name={icon} size={15} color={colors.ink} />
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paperSunken,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
    padding: space.lg,
    gap: space.sm,
    marginBottom: space.lg,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { ...type.bodyStrong },
  badge: {
    ...type.caption,
    fontSize: 10,
    color: colors.inkSoft,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  hint: { ...type.caption, color: colors.inkSoft },
  group: { ...type.overline, marginTop: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { ...type.label, color: colors.ink },
});
