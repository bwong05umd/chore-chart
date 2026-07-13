import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { PRODUCTS } from '@/lib/products';

/**
 * The shop at the bottom of the Rewards tab: buy a pack of animal spins, or
 * restore a broken streak. Presentational only — the Rewards screen owns the
 * purchase flow (useShop) and passes prices, the in-flight product, and the
 * restore eligibility down.
 */
export default function ShopSheet({
  available,
  spinsPrice,
  restorePrice,
  restorable,
  restoreStreak,
  purchasing,
  onBuySpins,
  onBuyRestore,
}: {
  available: boolean;
  spinsPrice: string;
  restorePrice: string;
  restorable: boolean;
  restoreStreak: number;
  /** Product id currently being purchased, or null. */
  purchasing: string | null;
  onBuySpins: () => void;
  onBuyRestore: () => void;
}) {
  const buyingSpins = purchasing === PRODUCTS.spins.id;
  const buyingRestore = purchasing === PRODUCTS.streakRestore.id;
  const anyBuying = purchasing !== null;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <MaterialCommunityIcons name="basket-outline" size={18} color={colors.marigold} />
        <Text style={styles.headText}>Shop</Text>
      </View>

      {/* Buy spins */}
      <Row
        icon="paw"
        title={PRODUCTS.spins.title}
        blurb={PRODUCTS.spins.blurb}
        price={spinsPrice}
        busy={buyingSpins}
        disabled={!available || anyBuying}
        onPress={onBuySpins}
      />

      <View style={styles.divider} />

      {/* Restore streak — only actionable when a broken streak exists */}
      <Row
        icon="fire"
        title={PRODUCTS.streakRestore.title}
        blurb={
          restorable
            ? `Bring your ${restoreStreak}-day streak back`
            : 'No broken streak to restore right now'
        }
        price={restorePrice}
        busy={buyingRestore}
        disabled={!available || anyBuying || !restorable}
        onPress={onBuyRestore}
      />

      {!available && (
        <Text style={styles.note}>
          In-app purchases need the full app build (a dev/TestFlight build) — they
          can’t run in Expo Go.
        </Text>
      )}
    </View>
  );
}

function Row({
  icon,
  title,
  blurb,
  price,
  busy,
  disabled,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  blurb: string;
  price: string;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <MaterialCommunityIcons name={icon} size={22} color={colors.clay} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowBlurb} numberOfLines={1}>
          {blurb}
        </Text>
      </View>
      <Pressable
        style={[styles.buyBtn, disabled && styles.buyBtnDisabled]}
        onPress={onPress}
        disabled={disabled}
      >
        {busy ? (
          <ActivityIndicator color={colors.onClay} size="small" />
        ) : (
          <Text style={styles.buyText}>{price}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
    gap: space.sm,
    marginTop: space.lg,
    ...shadow.card,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.xs },
  headText: { ...type.overline, color: colors.marigold },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.clayTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...type.bodyStrong },
  rowBlurb: { ...type.caption },
  buyBtn: {
    minWidth: 72,
    paddingHorizontal: space.md,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.clay,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.press,
  },
  buyBtnDisabled: { backgroundColor: colors.inkFaint, opacity: 0.7 },
  buyText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: space.xs },
  note: { ...type.caption, color: colors.inkFaint, marginTop: space.xs },
});
