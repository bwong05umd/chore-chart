import { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, layout, radius, shadow, space, type } from '@/lib/theme';
import { useFinished } from '@/hooks/useFinished';
import FinishedCard from '@/components/FinishedCard';
import PaperBackground from '@/components/PaperBackground';
import SectionHeader from '@/components/SectionHeader';
import SkeletonCard from '@/components/SkeletonCard';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export default function FinishedScreen() {
  const { loading, groups, total, reload } = useFinished();
  const [refreshing, setRefreshing] = useState(false);

  // Refresh whenever the tab regains focus (e.g. after completing a chore).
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

  const now = new Date();
  const dateLine = `${WEEKDAYS[now.getDay()]} · ${MONTHS[now.getMonth()]} ${now.getDate()}`;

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
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dateLine}>{dateLine}</Text>
              <Text style={styles.title}>Finished</Text>
            </View>
            {total > 0 && (
              <View style={styles.totalChip}>
                <MaterialCommunityIcons name="check-all" size={16} color={colors.pine} />
                <Text style={styles.totalText}>{total} done</Text>
              </View>
            )}
          </View>

          {loading ? (
            <View style={[styles.stack, { marginTop: space.lg }]}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : groups.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="check-all" size={30} color={colors.inkSoft} />
              </View>
              <Text style={styles.emptyTitle}>Nothing finished yet</Text>
              <Text style={styles.emptyBody}>
                Stamp a chore done on the Chart and it&apos;ll land here.
              </Text>
            </View>
          ) : (
            groups.map((group) => (
              <View key={group.key}>
                <SectionHeader title={group.label} count={group.items.length} />
                <View style={styles.stack}>
                  {group.items.map((item) => (
                    <FinishedCard key={item.id} item={item} />
                  ))}
                </View>
              </View>
            ))
          )}

          <View style={{ height: space.xxxl }} />
        </ScrollView>
      </SafeAreaView>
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
  totalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pineTint,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    marginTop: space.xs,
  },
  totalText: { ...type.caption, fontFamily: type.bodyStrong.fontFamily, color: colors.pineDeep },
  stack: { gap: space.md },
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
    marginTop: space.lg,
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
});
