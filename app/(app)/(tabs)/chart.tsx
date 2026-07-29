import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, layout, radius, shadow, space, type } from '@/lib/theme';
import { STATUS_ORDER } from '@/lib/choreStatus';
import { useAuth } from '@/lib/auth';
import { useChoreChart, type ChoreView } from '@/hooks/useChoreChart';
import { useSpinReminder } from '@/hooks/useSpinReminder';
import ChoreCard from '@/components/ChoreCard';
import HouseMenuModal from '@/components/HouseMenuModal';
import HouseMeter from '@/components/HouseMeter';
import PaperBackground from '@/components/PaperBackground';
import SectionHeader from '@/components/SectionHeader';
import SkeletonCard from '@/components/SkeletonCard';
import SpinReminderModal from '@/components/SpinReminderModal';
import UpForGrabsCard from '@/components/UpForGrabsCard';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// How long a freshly-stamped chore lingers on the Chart before it animates out
// to the Finished tab. Long enough to enjoy the stamp + undo if it was a slip.
const LINGER_MS = 4000;

export default function ChoreChartScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const {
    loading,
    houseName,
    joinCode,
    meterValue,
    meterMood,
    members,
    meId,
    streak,
    chores,
    upForGrabs,
    reload,
    completeChore,
    undoChore,
    claimChore,
    reassignChore,
  } = useChoreChart();

  const [refreshing, setRefreshing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Nudge the player to the Rewards wheel if they have a spin waiting — shown
  // after they've been in the app a bit, not the instant they land here.
  const spinReminder = useSpinReminder();

  // Chores completed this session that are still mid-linger, mapped to the sort
  // weight they held *before* being stamped. A done chore shows on the Chart
  // only while it's in here; once its timer fires it drops out of the live stack
  // (it lives on in the Finished tab). Holding the pre-done weight keeps the card
  // frozen in place during its linger instead of jumping to the bottom — so the
  // confetti and pop play right where the user tapped. Done chores from a prior
  // session/period are never in here, so they don't reappear.
  const [lingering, setLingering] = useState<Map<string, number>>(new Map());
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const clearTimer = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) {
      clearTimeout(t);
      timers.current.delete(id);
    }
  }, []);

  const handleComplete = useCallback(
    (id: string) => {
      // Freeze the card's current rank so it stays put while the confetti plays,
      // rather than re-sorting to the bottom the instant its status flips to done.
      const frozen = chores.find((c) => c.id === id);
      const weight = frozen ? STATUS_ORDER[frozen.status] : STATUS_ORDER.pending;
      completeChore(id);
      setLingering((prev) => new Map(prev).set(id, weight));
      clearTimer(id);
      timers.current.set(
        id,
        setTimeout(() => {
          setLingering((prev) => {
            const next = new Map(prev);
            next.delete(id);
            return next;
          });
          timers.current.delete(id);
        }, LINGER_MS)
      );
    },
    [completeChore, clearTimer, chores]
  );

  const handleUndo = useCallback(
    (id: string) => {
      undoChore(id);
      clearTimer(id);
      setLingering((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
    },
    [undoChore, clearTimer]
  );

  // Cancel any pending linger timers on unmount.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  // Reload whenever the screen regains focus (e.g. after adding a chore).
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  // The live stack: pending chores, plus done ones still inside their linger.
  // A lingering chore sorts by its frozen pre-done weight so it holds its slot
  // (Array.sort is stable) until its timer fires and it fades to Finished.
  const sorted = useMemo(
    () =>
      chores
        .filter((c) => c.status !== 'done' || lingering.has(c.id))
        .sort((a, b) => {
          const wa = lingering.get(a.id) ?? STATUS_ORDER[a.status];
          const wb = lingering.get(b.id) ?? STATUS_ORDER[b.status];
          return wa - wb;
        }),
    [chores, lingering]
  );

  const onReassign = (chore: ChoreView) => {
    Alert.alert(
      'Reassign chore',
      `Who should handle "${chore.title}"?`,
      [
        ...members.map((m) => ({
          text: m.id === meId ? `${m.name} (me)` : m.name,
          onPress: () => reassignChore(chore.id, m.id),
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ],
      { cancelable: true }
    );
  };

  const now = new Date();
  const dateLine = `${WEEKDAYS[now.getDay()]} · ${MONTHS[now.getMonth()]} ${now.getDate()}`;
  const nothingToDo = sorted.length === 0 && upForGrabs.length === 0;
  // No chores at all (onboarding) vs. everything done for now (caught up).
  const isEmpty = nothingToDo && chores.length === 0;
  const caughtUp = nothingToDo && chores.length > 0;

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.clay} />
          }
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dateLine}>{dateLine}</Text>
              <Text style={styles.title}>Today</Text>
            </View>
            <View style={styles.headerRight}>
              {streak > 0 && (
                <View style={styles.streakChip}>
                  <MaterialCommunityIcons name="fire" size={16} color={colors.marigold} />
                  <Text style={styles.streakText}>
                    {streak}-day streak
                  </Text>
                </View>
              )}
              <View style={styles.headerBtns}>
                <Pressable
                  onPress={() => router.push('/rota')}
                  hitSlop={8}
                  style={styles.menuBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Open the rota"
                >
                  <MaterialCommunityIcons
                    name="calendar-account-outline"
                    size={20}
                    color={colors.ink}
                  />
                </Pressable>
                <Pressable onPress={() => setMenuOpen(true)} hitSlop={8} style={styles.menuBtn}>
                  <MaterialCommunityIcons name="dots-horizontal" size={22} color={colors.ink} />
                </Pressable>
              </View>
            </View>
          </View>

          {/* Shared house meter */}
          <HouseMeter value={meterValue} mood={meterMood} houseName={houseName} />

          {loading ? (
            <View style={[styles.stack, { marginTop: space.xl }]}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
            <>
              {/* The chart */}
              <View style={styles.sectionRow}>
                <SectionHeader title="The Chart" count={sorted.length} />
                <Pressable
                  onPress={() => router.push('/new-chore')}
                  hitSlop={8}
                  style={styles.addBtn}
                >
                  <MaterialCommunityIcons name="plus" size={18} color={colors.onClay} />
                  <Text style={styles.addText}>New chore</Text>
                </Pressable>
              </View>

              {isEmpty ? (
                <View style={styles.empty}>
                  <View style={styles.emptyIcon}>
                    <MaterialCommunityIcons
                      name="clipboard-text-outline"
                      size={30}
                      color={colors.inkSoft}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>No chores yet</Text>
                  <Text style={styles.emptyBody}>
                    Add your first chore and decide who&apos;s on it — fixed, rotating, or
                    up for grabs.
                  </Text>
                  <Pressable
                    onPress={() => router.push('/new-chore')}
                    style={styles.emptyBtn}
                  >
                    <MaterialCommunityIcons name="plus" size={18} color={colors.onClay} />
                    <Text style={styles.addText}>Add a chore</Text>
                  </Pressable>
                </View>
              ) : caughtUp ? (
                <View style={styles.empty}>
                  <View style={styles.emptyIcon}>
                    <MaterialCommunityIcons name="check-all" size={30} color={colors.pine} />
                  </View>
                  <Text style={styles.emptyTitle}>All done for now</Text>
                  <Text style={styles.emptyBody}>
                    Everything&apos;s stamped. Completed chores are in the Finished tab.
                  </Text>
                  <Pressable onPress={() => router.push('/finished')} style={styles.finishedBtn}>
                    <MaterialCommunityIcons name="check-all" size={18} color={colors.pine} />
                    <Text style={styles.finishedText}>View Finished</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.stack}>
                  {sorted.map((chore) => (
                    <ChoreCard
                      key={chore.id}
                      chore={chore}
                      onComplete={handleComplete}
                      onUndo={handleUndo}
                      onReassign={onReassign}
                    />
                  ))}
                </View>
              )}

              {/* Up For Grabs */}
              {upForGrabs.length > 0 && (
                <>
                  <SectionHeader title="Up For Grabs" count={upForGrabs.length} />
                  <Text style={styles.sectionHint}>
                    Unclaimed chores — tap to add one to your list.
                  </Text>
                  <View style={styles.stack}>
                    {upForGrabs.map((chore) => (
                      <UpForGrabsCard key={chore.id} chore={chore} onClaim={claimChore} />
                    ))}
                  </View>
                </>
              )}
            </>
          )}

          <View style={{ height: space.xxxl }} />
        </ScrollView>
      </SafeAreaView>

      <HouseMenuModal
        visible={menuOpen}
        houseName={houseName}
        joinCode={joinCode}
        memberCount={members.length}
        onSignOut={() => {
          setMenuOpen(false);
          signOut();
        }}
        onClose={() => setMenuOpen(false)}
      />

      <SpinReminderModal
        visible={spinReminder.visible}
        hasAccessory={spinReminder.hasAccessory}
        hasAnimal={spinReminder.hasAnimal}
        onSpin={() => {
          spinReminder.dismiss();
          router.push('/rewards');
        }}
        onClose={spinReminder.dismiss}
      />
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: layout.screenGutter, paddingTop: space.sm },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: space.lg,
    marginTop: space.sm,
  },
  dateLine: { ...type.overline, marginBottom: 2 },
  title: { ...type.display },
  headerRight: { alignItems: 'flex-end', gap: space.sm, marginTop: space.xs },
  headerBtns: { flexDirection: 'row', gap: space.sm },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.marigoldTint,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
  },
  streakText: { ...type.caption, fontFamily: type.bodyStrong.fontFamily, color: colors.marigoldDeep },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.clay,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  addText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
  stack: { gap: space.md },
  sectionHint: { ...type.caption, color: colors.inkSoft, marginBottom: space.md, marginTop: -4 },
  empty: {
    alignItems: 'center',
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
    padding: space.xl,
    gap: space.sm,
    ...shadow.card,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  emptyTitle: { ...type.h2 },
  emptyBody: { ...type.caption, textAlign: 'center', lineHeight: 18, paddingHorizontal: space.md },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.clay,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    marginTop: space.sm,
  },
  finishedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.pineTint,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    marginTop: space.sm,
  },
  finishedText: { ...type.label, color: colors.pineDeep, fontFamily: type.bodyStrong.fontFamily },
});
