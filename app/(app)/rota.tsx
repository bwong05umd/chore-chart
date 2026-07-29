import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, layout, radius, shadow, space, type } from '@/lib/theme';
import { choreIcon } from '@/lib/choreIcons';
import { useRota } from '@/hooks/useRota';
import type { RotaWeek } from '@/lib/rotation';
import MemberChip from '@/components/MemberChip';
import PaperBackground from '@/components/PaperBackground';
import SectionHeader from '@/components/SectionHeader';
import SkeletonCard from '@/components/SkeletonCard';

type Lens = 'everyone' | 'me';

/**
 * The Rota — the duty roster behind the chart. "Everyone" reads down the weeks
 * to settle who has what; "Me" collapses to the one question people actually
 * open this for: when am I next up.
 *
 * Nothing here is stored — every turn is derived from the chore's rotation
 * settings (lib/rotation.ts), so the schedule can't drift from the settings.
 */
export default function RotaScreen() {
  const router = useRouter();
  const { chore: focusId } = useLocalSearchParams<{ chore?: string }>();
  const { loading, weeks, myTurns, fixed, hasRotating, reload } = useRota();

  const [lens, setLens] = useState<Lens>('everyone');
  const [refreshing, setRefreshing] = useState(false);
  const [focused, setFocused] = useState<string | undefined>(focusId);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  // Arriving from a chore card's "Next week" line narrows the rota to that one
  // chore, which beats trying to scroll someone to a row buried three weeks in.
  const shown: RotaWeek[] = useMemo(
    () =>
      focused
        ? weeks.map((w) => ({ ...w, rows: w.rows.filter((r) => r.choreId === focused) }))
        : weeks,
    [weeks, focused]
  );

  const focusedTitle = useMemo(() => {
    if (!focused) return null;
    for (const week of weeks) {
      const row = week.rows.find((r) => r.choreId === focused);
      if (row) return row.title;
    }
    return null;
  }, [weeks, focused]);

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>Who&apos;s on what</Text>
            <Text style={styles.title}>The Rota</Text>
          </View>
        </View>

        {hasRotating && (
          <View style={styles.lensRow}>
            <LensToggle value={lens} onChange={setLens} />
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.clay} />
          }
        >
          {loading ? (
            <View style={styles.stack}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : !hasRotating ? (
            <EmptyRota onAdd={() => router.push('/new-chore')} />
          ) : (
            <>
              {focusedTitle && (
                <Pressable onPress={() => setFocused(undefined)} style={styles.filterChip}>
                  <Text style={styles.filterText}>Only {focusedTitle}</Text>
                  <MaterialCommunityIcons name="close" size={14} color={colors.clayDeep} />
                </Pressable>
              )}

              {lens === 'me' ? (
                <MyTurnsList turns={myTurns} />
              ) : (
                <View style={styles.stack}>
                  {shown.map((week) => (
                    <WeekCard key={week.weekStart} week={week} />
                  ))}
                </View>
              )}

              {lens === 'everyone' && !focused && fixed.length > 0 && (
                <>
                  <SectionHeader title="Always the same person" count={fixed.length} />
                  <Text style={styles.sectionHint}>
                    Fixed chores don&apos;t rotate, so they sit outside the weeks above.
                  </Text>
                  <View style={styles.fixedCard}>
                    <View style={styles.highlight} />
                    {fixed.map((f, i) => (
                      <View key={f.id}>
                        {i > 0 && <View style={styles.rule} />}
                        <View style={styles.row}>
                          <View style={styles.iconChip}>
                            <MaterialCommunityIcons
                              name={choreIcon(f.icon)}
                              size={18}
                              color={colors.inkSoft}
                            />
                          </View>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {f.title}
                          </Text>
                          <View style={{ flex: 1 }} />
                          <Text style={styles.ownerName} numberOfLines={1}>
                            {f.ownerIsMe ? 'You' : f.ownerName}
                          </Text>
                          <MemberChip name={f.ownerName} isMe={f.ownerIsMe} size={28} />
                        </View>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </>
          )}

          <View style={{ height: space.xxxl }} />
        </ScrollView>
      </SafeAreaView>
    </PaperBackground>
  );
}

// ---------------------------------------------------------------------------

function LensToggle({ value, onChange }: { value: Lens; onChange: (v: Lens) => void }) {
  const options: { value: Lens; label: string }[] = [
    { value: 'everyone', label: 'Everyone' },
    { value: 'me', label: 'Me' },
  ];
  return (
    <View style={seg.wrap}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[seg.item, active && seg.itemActive]}
          >
            <Text style={[seg.label, active && seg.labelActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function WeekCard({ week }: { week: RotaWeek }) {
  return (
    <View style={styles.weekCard}>
      <View style={styles.highlight} />
      <View style={styles.weekHead}>
        {week.label ? <Text style={styles.weekLabel}>{week.label}</Text> : null}
        <Text style={[styles.weekRange, !week.label && styles.weekRangeAlone]}>
          {week.rangeLabel}
        </Text>
      </View>

      {week.rows.length === 0 ? (
        <Text style={styles.weekEmpty}>Nothing rotating this week.</Text>
      ) : (
        week.rows.map((row, i) => (
          <View key={row.choreId}>
            {i > 0 && <View style={styles.rule} />}
            {row.kind === 'weekly' ? (
              <View style={styles.row}>
                <View style={styles.iconChip}>
                  <MaterialCommunityIcons
                    name={choreIcon(row.icon)}
                    size={18}
                    color={colors.inkSoft}
                  />
                </View>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {row.title}
                </Text>
                <View style={{ flex: 1 }} />
                <View style={styles.ownerCol}>
                  <Text style={styles.ownerName} numberOfLines={1}>
                    {row.owner.isMe ? 'You' : row.owner.name}
                  </Text>
                  {row.isCover && <Text style={styles.coverNote}>covering</Text>}
                </View>
                <MemberChip name={row.owner.name} isMe={row.owner.isMe} size={30} />
              </View>
            ) : (
              <View style={styles.dailyRow}>
                <View style={styles.row}>
                  <View style={styles.iconChip}>
                    <MaterialCommunityIcons
                      name={choreIcon(row.icon)}
                      size={18}
                      color={colors.inkSoft}
                    />
                  </View>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {row.title}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <Text style={styles.cadenceTag}>daily</Text>
                </View>
                <View style={styles.strip}>
                  {row.days.map((day) => (
                    <View key={day.date} style={styles.dayCell}>
                      <Text style={[styles.dayLabel, day.isToday && styles.dayLabelToday]}>
                        {day.dayLabel}
                      </Text>
                      <MemberChip
                        name={day.owner?.name ?? null}
                        isMe={day.owner?.isMe ?? false}
                        size={30}
                      />
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        ))
      )}
    </View>
  );
}

function MyTurnsList({ turns }: { turns: { choreId: string; title: string; icon: string; date: string; whenLabel: string }[] }) {
  if (turns.length === 0) {
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name="calendar-check-outline" size={30} color={colors.pine} />
        </View>
        <Text style={styles.emptyTitle}>You&apos;re not up</Text>
        <Text style={styles.emptyBody}>
          No rotating chores land on you in the weeks ahead. Enjoy it.
        </Text>
      </View>
    );
  }

  return (
    <>
      <SectionHeader title="Your turns" count={turns.length} />
      <View style={styles.fixedCard}>
        <View style={styles.highlight} />
        {turns.map((t, i) => (
          <View key={`${t.choreId}|${t.date}`}>
            {i > 0 && <View style={styles.rule} />}
            <View style={styles.row}>
              <View style={styles.iconChip}>
                <MaterialCommunityIcons
                  name={choreIcon(t.icon)}
                  size={18}
                  color={colors.inkSoft}
                />
              </View>
              <View style={styles.turnCol}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {t.title}
                </Text>
                <Text style={styles.turnWhen}>{t.whenLabel}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

function EmptyRota({ onAdd }: { onAdd: () => void }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <MaterialCommunityIcons name="account-sync-outline" size={30} color={colors.inkSoft} />
      </View>
      <Text style={styles.emptyTitle}>Nothing rotates yet</Text>
      <Text style={styles.emptyBody}>
        Set a chore&apos;s assignment to Rotating and pick an order — the rota fills itself in
        from there, handing over each day or week.
      </Text>
      <Pressable onPress={onAdd} style={styles.emptyBtn}>
        <MaterialCommunityIcons name="plus" size={18} color={colors.onClay} />
        <Text style={styles.emptyBtnText}>Add a rotating chore</Text>
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: layout.screenGutter,
    marginTop: space.sm,
  },
  back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  eyebrow: { ...type.overline, marginBottom: 2 },
  title: { ...type.display, fontSize: 28 },
  lensRow: { paddingHorizontal: layout.screenGutter, marginTop: space.lg },
  scroll: { paddingHorizontal: layout.screenGutter, paddingTop: space.lg },
  stack: { gap: space.md },

  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.clayTint,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    marginBottom: space.md,
  },
  filterText: {
    ...type.caption,
    color: colors.clayDeep,
    fontFamily: type.bodyStrong.fontFamily,
  },

  weekCard: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: layout.cardPadding,
    paddingBottom: space.xs,
    overflow: 'hidden',
    ...shadow.card,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.highlight,
    opacity: 0.4,
  },
  weekHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  weekLabel: { ...type.overline, color: colors.ink },
  weekRange: { ...type.caption, color: colors.inkFaint },
  weekRangeAlone: { ...type.overline, color: colors.ink },
  weekEmpty: { ...type.caption, color: colors.inkFaint, paddingBottom: space.md },

  rule: { height: 1, backgroundColor: colors.line },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  iconChip: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { ...type.body, fontFamily: type.bodyStrong.fontFamily },
  ownerCol: { alignItems: 'flex-end' },
  ownerName: { ...type.label, color: colors.inkSoft },
  coverNote: { ...type.caption, color: colors.clayDeep, fontSize: 11 },
  cadenceTag: { ...type.caption, color: colors.inkFaint },

  dailyRow: { paddingBottom: space.md },
  strip: { flexDirection: 'row', justifyContent: 'space-between', gap: space.xs },
  dayCell: { alignItems: 'center', gap: 5, flex: 1 },
  dayLabel: { ...type.caption, color: colors.inkFaint, fontSize: 11 },
  dayLabelToday: { color: colors.ink, fontFamily: type.bodyStrong.fontFamily },

  fixedCard: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: layout.cardPadding,
    overflow: 'hidden',
    ...shadow.card,
  },
  turnCol: { flex: 1, gap: 2 },
  turnWhen: { ...type.caption, color: colors.inkSoft },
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
  emptyBtnText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
});

const seg = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.paperSunken,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
  },
  item: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' },
  itemActive: { backgroundColor: colors.paperRaised, ...shadow.press },
  label: { ...type.label, color: colors.inkSoft },
  labelActive: { color: colors.ink, fontFamily: type.bodyStrong.fontFamily },
});
