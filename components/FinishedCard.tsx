import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { choreIcon } from '@/lib/choreIcons';
import type { FinishedItem } from '@/hooks/useFinished';

/**
 * A read-only row in the Finished log: the stamped chore, who did it, and when.
 * Slimmer and calmer than ChoreCard — no stamp well, no actions. The filled
 * pine check marks it permanently done.
 */
export default function FinishedCard({ item }: { item: FinishedItem }) {
  const time = new Date(item.completedAt).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <View style={styles.card}>
      <View style={styles.highlight} pointerEvents="none" />

      <View style={styles.iconChip}>
        <MaterialCommunityIcons name={choreIcon(item.icon)} size={20} color={colors.ink} />
      </View>

      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <MaterialCommunityIcons name="check-circle" size={14} color={colors.pine} />
          <Text style={styles.by}>{item.completedByName}</Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.time}>{time}</Text>
        </View>
      </View>
    </View>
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
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow.card,
    overflow: 'hidden',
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
  iconChip: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1, gap: 3 },
  title: { ...type.h2, fontSize: 17, lineHeight: 21 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  by: { ...type.label, color: colors.pineDeep, fontFamily: type.bodyStrong.fontFamily },
  dot: { ...type.caption, color: colors.inkFaint },
  time: { ...type.caption },
});
