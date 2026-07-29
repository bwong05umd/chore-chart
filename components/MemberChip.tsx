import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, type } from '@/lib/theme';

/**
 * A housemate's initial in a small disc — the rota's unit of "whose turn".
 *
 * Members are deliberately *not* color-coded. Clay and pine already carry
 * status meaning (overdue / done) on the chart, so tinting people with them
 * would make a rota cell read as a state it isn't; marigold is reserved for
 * rewards (DESIGN.md). So everyone is neutral paper and identity is carried by
 * the letter, leaving exactly one accent in play: clay marks *you*. That makes
 * "which of these are mine" a single-glance scan down the column.
 *
 * `name: null` renders the empty well used for days already gone.
 */
export default function MemberChip({
  name,
  isMe = false,
  size = 32,
}: {
  name: string | null;
  isMe?: boolean;
  size?: number;
}) {
  const dimensions = { width: size, height: size, borderRadius: radius.pill };

  if (!name) {
    return <View style={[styles.base, styles.empty, dimensions]} />;
  }

  return (
    <View style={[styles.base, isMe ? styles.mine : styles.theirs, dimensions]}>
      <Text
        style={[styles.letter, isMe && styles.letterMine, { fontSize: Math.round(size * 0.44) }]}
        numberOfLines={1}
      >
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  theirs: { backgroundColor: colors.paperSunken, borderColor: colors.line },
  mine: { backgroundColor: colors.clayTint, borderColor: colors.clay },
  empty: {
    backgroundColor: 'transparent',
    borderColor: colors.line,
    borderStyle: 'dashed',
  },
  letter: { ...type.label, fontFamily: type.bodyStrong.fontFamily, color: colors.inkSoft },
  letterMine: { color: colors.clayDeep },
});
