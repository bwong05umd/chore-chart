import { StyleSheet, Text, View } from 'react-native';

import { colors, space, type } from '@/lib/theme';

/** Small eyebrow header used above each section of the chore chart. */
export default function SectionHeader({
  title,
  count,
}: {
  title: string;
  count?: number;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {count !== undefined && (
        <View style={styles.countPill}>
          <Text style={styles.countText}>{count}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginBottom: space.md,
    marginTop: space.xl,
  },
  title: { ...type.overline },
  countPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperSunken,
  },
  countText: {
    ...type.caption,
    fontFamily: type.overline.fontFamily,
    color: colors.inkSoft,
    fontSize: 11,
  },
});
