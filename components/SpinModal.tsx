import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { colors, motion, radius, shadow, space, type } from '@/lib/theme';
import { rarityMeta, RARITY_ORDER, type SpinReward } from '@/lib/rewards';
import Avatar, { type EquippedCosmetics } from './Avatar';
import Confetti, { ConfettiHandle } from './Confetti';
import type { CosmeticRarity } from '@/types';

// ---------------------------------------------------------------------------
// SpinModal — the full spin experience in one popup. Tapping "Spin" resolves
// the reward server-side, then opens this modal which:
//   1. SPIN — scrolls a CS:GO-style strip of decoys to the planted winner under
//      a glowing center spotlight, with haptic ticks that thin out as it slows.
//   2. REVEAL — the strip dissolves and the won item springs in over a confetti
//      burst with rotating rarity rays, a rarity pill, and an Equip CTA.
// The parent never animates anything; it just hands over the resolved reward.
// ---------------------------------------------------------------------------

export type ReelItem = {
  id: string;
  rarity: CosmeticRarity;
  animalKey: string;
  equipped?: EquippedCosmetics;
};

const BAND_H = 132;
const TILE_W = 96; // per-tile horizontal stride (tile + its margins)
const AVATAR = 72;
const SPOT_W = 92; // center spotlight column width

const STRIP_LEN = 56; // total tiles built per spin
const WIN_INDEX = 50; // winner lands here; trailing decoys keep it off-edge
const SPIN_MS = 4600;

const RARITY_PUNCH: Record<string, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

const RAY_COUNT = 12;
const RAY_RING = 210;

// Decoy rarity bias so the blur reads like a real case: commons stream past
// often, legendaries flash by rarely. Weight halves each tier up the ladder.
function decoyWeight(rarity: CosmeticRarity): number {
  return 2 ** (RARITY_ORDER.length - 1 - RARITY_ORDER.indexOf(rarity));
}

function pickDecoy(pool: ReelItem[]): ReelItem {
  const total = pool.reduce((s, it) => s + decoyWeight(it.rarity), 0);
  let r = Math.random() * total;
  for (const it of pool) {
    r -= decoyWeight(it.rarity);
    if (r <= 0) return it;
  }
  return pool[pool.length - 1];
}

/** Build the spin strip: weighted decoys with `winner` planted at WIN_INDEX. */
function buildStrip(pool: ReelItem[], winner: ReelItem): ReelItem[] {
  const src = pool.length ? pool : [winner];
  return Array.from({ length: STRIP_LEN }, (_, i) =>
    i === WIN_INDEX ? winner : pickDecoy(src)
  );
}

function Tile({ item }: { item: ReelItem }) {
  const meta = rarityMeta(item.rarity);
  return (
    <View style={styles.tileWrap}>
      <View style={[styles.tile, { backgroundColor: meta.tint, borderColor: meta.color }]}>
        <Avatar animalKey={item.animalKey} equipped={item.equipped} size={AVATAR} framed={false} />
        <View style={[styles.rarityBar, { backgroundColor: meta.color }]} />
      </View>
    </View>
  );
}

/** A slowly-rotating sunburst of rays in the rarity color, behind the won item. */
function Rays({ color, animate }: { color: string; animate: boolean }) {
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!animate) return;
    spin.value = withRepeat(withTiming(360, { duration: 11000, easing: Easing.linear }), -1);
    return () => {
      spin.value = 0;
    };
  }, [animate, spin]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));

  return (
    <Animated.View style={[styles.rays, style]} pointerEvents="none">
      {Array.from({ length: RAY_COUNT }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.ray,
            {
              backgroundColor: color,
              transform: [{ rotate: `${(360 / RAY_COUNT) * i}deg` }, { translateY: -RAY_RING / 3.4 }],
            },
          ]}
        />
      ))}
    </Animated.View>
  );
}

/** Build the won ReelItem from a resolved reward (for the planted winner tile). */
function winnerTile(reward: SpinReward, previewAnimalKey: string): ReelItem | null {
  if (reward.kind === 'animal') {
    return { id: reward.key, rarity: reward.rarity, animalKey: reward.key };
  }
  if (reward.kind === 'cosmetic') {
    return {
      id: reward.key,
      rarity: reward.rarity,
      animalKey: previewAnimalKey,
      equipped: (reward.slot ? { [reward.slot]: reward.key } : {}) as EquippedCosmetics,
    };
  }
  return null;
}

export default function SpinModal({
  visible,
  wheel,
  pool,
  reward,
  previewAnimalKey,
  onSettled,
  onEquip,
  onClose,
}: {
  visible: boolean;
  /** Which wheel opened the modal — names the right pool in the "all owned" message. */
  wheel: 'accessory' | 'animal';
  pool: ReelItem[];
  reward: SpinReward | null;
  previewAnimalKey: string;
  /** Fired once the spin lands (or is skipped) — parent refreshes the closet. */
  onSettled: () => void;
  onEquip: () => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const confetti = useRef<ConfettiHandle>(null);

  const [stage, setStage] = useState<'spin' | 'reveal'>('spin');
  const [spinStrip, setSpinStrip] = useState<ReelItem[]>([]);
  const [spinTick, setSpinTick] = useState(0);
  const [viewportW, setViewportW] = useState(0);

  const x = useSharedValue(0);
  const ticking = useSharedValue(false);
  const spotPulse = useSharedValue(0); // breathing glow on the spotlight while spinning
  const land = useSharedValue(0); // quick punch when the winner lands
  const pop = useSharedValue(0); // reveal: item springs in
  const glow = useSharedValue(0); // reveal: rarity halo pulse
  const lastHaptic = useRef(0);

  const isWin = !!reward && reward.kind !== 'none';
  const meta = isWin ? rarityMeta(reward.rarity) : null;
  const punch = isWin ? RARITY_PUNCH[reward.rarity] ?? 0 : 0;

  const settle = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    land.value = withSequence(
      withTiming(1, { duration: 120, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 260, easing: Easing.inOut(Easing.quad) })
    );
    onSettled();
    setStage('reveal');
  }, [land, onSettled]);

  // Open the modal → kick off the chosen path. A `none` result (pool exhausted)
  // or reduced motion skips straight to the reveal/message.
  useEffect(() => {
    if (!visible) {
      // Reset so the next open always starts fresh from the spin.
      cancelAnimation(x);
      x.value = 0;
      ticking.value = false;
      spotPulse.value = 0;
      pop.value = 0;
      glow.value = 0;
      setStage('spin');
      setSpinStrip([]);
      return;
    }
    if (!reward) return;
    const won = winnerTile(reward, previewAnimalKey);
    if (!won || reduceMotion) {
      onSettled();
      setStage('reveal');
      return;
    }
    setStage('spin');
    setSpinStrip(buildStrip(pool, won));
    setSpinTick((t) => t + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // The fast spin to the planted winner — runs once the strip & viewport exist.
  useEffect(() => {
    if (spinTick === 0 || stage !== 'spin' || !viewportW || spinStrip.length === 0) return;
    const jitter = (Math.random() - 0.5) * TILE_W * 0.5;
    const dest = viewportW / 2 - (WIN_INDEX * TILE_W + TILE_W / 2) + jitter;
    cancelAnimation(x);
    x.value = 0;
    ticking.value = true;
    spotPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 720, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.35, { duration: 720, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
    x.value = withTiming(
      dest,
      { duration: SPIN_MS, easing: Easing.bezier(0.12, 0.7, 0.1, 1) },
      (finished) => {
        ticking.value = false;
        spotPulse.value = 0;
        if (finished) runOnJS(settle)();
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinTick, viewportW]);

  // Haptic "tick" each time a tile crosses the marker — throttled, thins out as
  // the strip slows because crossings naturally space out.
  const tick = () => {
    const now = Date.now();
    if (now - lastHaptic.current < 70) return;
    lastHaptic.current = now;
    Haptics.selectionAsync().catch(() => {});
  };
  useAnimatedReaction(
    () => (viewportW ? Math.round((viewportW / 2 - x.value - TILE_W / 2) / TILE_W) : 0),
    (cur, prev) => {
      if (ticking.value && prev !== null && cur !== prev) runOnJS(tick)();
    }
  );

  // Reveal choreography: the item springs in, a rarity glow breathes, confetti
  // bursts (twice for the rarer tiers).
  useEffect(() => {
    if (stage !== 'reveal' || !isWin) return;
    if (reduceMotion) {
      pop.value = 1;
      glow.value = 1;
      return;
    }
    pop.value = 0;
    pop.value = withDelay(80, withSpring(1, motion.spring.stamp));
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.7, { duration: 1100, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
    const t1 = setTimeout(() => confetti.current?.burst(), 160);
    const t2 = punch >= 2 ? setTimeout(() => confetti.current?.burst(), 520) : undefined;
    const t3 = punch >= 4 ? setTimeout(() => confetti.current?.burst(), 880) : undefined;
    return () => {
      clearTimeout(t1);
      if (t2) clearTimeout(t2);
      if (t3) clearTimeout(t3);
      glow.value = 0;
    };
  }, [stage, isWin, reduceMotion, punch, pop, glow]);

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const spotStyle = useAnimatedStyle(() => ({
    opacity: 0.5 + spotPulse.value * 0.45,
    transform: [{ scale: 1 + spotPulse.value * 0.05 + land.value * 0.06 }],
  }));
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.4 + pop.value * 0.6 }, { rotate: `${(1 - pop.value) * -8}deg` }],
    opacity: Math.min(1, pop.value * 1.5),
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.18 + glow.value * 0.22,
    transform: [{ scale: 0.9 + glow.value * 0.25 }],
  }));

  const equipped: EquippedCosmetics =
    reward && reward.kind === 'cosmetic' && reward.slot
      ? ({ [reward.slot]: reward.key } as EquippedCosmetics)
      : {};

  const confettiCount = 12 + punch * 5;
  const heading =
    reward?.kind === 'animal' ? 'Finding a new friend' : 'Spinning for a cosmetic';

  const edge = colors.paperRaised;
  const edgeClear = 'rgba(251, 246, 236, 0)'; // paperRaised, alpha 0

  const strip = useMemo(() => spinStrip, [spinStrip]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View
          entering={reduceMotion ? undefined : FadeIn.duration(180)}
          style={styles.card}
        >
          <Confetti ref={confetti} count={confettiCount} />

          {stage === 'spin' ? (
            <>
              <Text style={styles.kicker}>{heading}</Text>
              <View style={styles.dotsRow}>
                <SpinningSparkle />
              </View>

              <View
                style={styles.reelWrap}
                onLayout={(e) => setViewportW(e.nativeEvent.layout.width)}
              >
                <View style={styles.band}>
                  <Animated.View style={[styles.row, rowStyle]}>
                    {strip.map((it, i) => (
                      <Tile key={`${spinTick}-${i}`} item={it} />
                    ))}
                  </Animated.View>
                </View>

                {/* Edge fades — tiles dissolve into the card at both ends. */}
                <LinearGradient
                  colors={[edge, edgeClear]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.fade, { left: 0 }]}
                  pointerEvents="none"
                />
                <LinearGradient
                  colors={[edgeClear, edge]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.fade, { right: 0 }]}
                  pointerEvents="none"
                />

                {/* Glowing center spotlight the winner comes to rest under. */}
                <Animated.View style={[styles.spotlight, spotStyle]} pointerEvents="none">
                  <View style={styles.spotInner} />
                </Animated.View>
                <View style={styles.markerTop} pointerEvents="none" />
                <View style={styles.markerBottom} pointerEvents="none" />
              </View>

              <Text style={styles.hint}>Good luck!</Text>
            </>
          ) : isWin ? (
            <>
              <Text style={styles.kicker}>
                You won a{reward!.kind === 'animal' ? ' new friend' : ' cosmetic'}!
              </Text>

              <View style={styles.avatarWrap}>
                {punch >= 1 && <Rays color={meta!.color} animate={!reduceMotion} />}
                <Animated.View
                  style={[styles.glow, { backgroundColor: meta!.tint }, glowStyle]}
                  pointerEvents="none"
                />
                <Animated.View style={popStyle}>
                  <Avatar
                    animalKey={reward!.kind === 'animal' ? reward!.key : previewAnimalKey}
                    equipped={equipped}
                    size={156}
                  />
                </Animated.View>
              </View>

              <Animated.View
                entering={reduceMotion ? undefined : FadeInDown.delay(260).springify().damping(16)}
                style={[styles.rarityPill, { backgroundColor: meta!.tint }]}
              >
                <View style={[styles.rarityDot, { backgroundColor: meta!.color }]} />
                <Text style={[styles.rarityText, { color: meta!.color }]}>{meta!.label}</Text>
              </Animated.View>
              <Animated.Text
                entering={reduceMotion ? undefined : FadeInDown.delay(340).springify().damping(16)}
                style={styles.name}
              >
                {reward!.name}
              </Animated.Text>

              <Pressable style={styles.primaryBtn} onPress={onEquip}>
                <MaterialCommunityIcons name="check" size={18} color={colors.onClay} />
                <Text style={styles.primaryText}>
                  {reward!.kind === 'animal' ? 'Switch to it' : 'Equip now'}
                </Text>
              </Pressable>
              <Pressable style={styles.secondaryBtn} onPress={onClose} hitSlop={8}>
                <Text style={styles.secondaryText}>Keep in closet</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.avatarWrap}>
                <Avatar animalKey={previewAnimalKey} size={120} />
              </View>
              <Text style={styles.name}>All collected!</Text>
              <Text style={styles.body}>
                {wheel === 'animal'
                  ? "You've befriended every animal — the whole crew is yours. Nothing left to win on this wheel!"
                  : "You've unlocked every cosmetic. Your closet is complete — nothing left to win here!"}
              </Text>
              <Pressable style={styles.primaryBtn} onPress={onClose}>
                <Text style={styles.primaryText}>Got it</Text>
              </Pressable>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

/** A gently spinning sparkle that signals the wheel is live. */
function SpinningSparkle() {
  const reduceMotion = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    r.value = withRepeat(withTiming(360, { duration: 2400, easing: Easing.linear }), -1);
    return () => {
      r.value = 0;
    };
  }, [reduceMotion, r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <MaterialCommunityIcons name="star-four-points" size={22} color={colors.marigold} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(46, 42, 35, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: space.xl,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    gap: space.sm,
    ...shadow.raised,
    overflow: 'hidden',
  },
  kicker: { ...type.overline, color: colors.clay },
  dotsRow: { height: 26, alignItems: 'center', justifyContent: 'center' },

  // Spin stage
  reelWrap: {
    alignSelf: 'stretch',
    height: BAND_H,
    justifyContent: 'center',
    marginVertical: space.sm,
  },
  band: {
    height: BAND_H,
    overflow: 'hidden',
    borderRadius: radius.md,
    backgroundColor: colors.paperSunken,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  tileWrap: { width: TILE_W, alignItems: 'center', justifyContent: 'center' },
  tile: {
    width: TILE_W - 14,
    paddingTop: 7,
    alignItems: 'center',
    borderRadius: radius.sm,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  rarityBar: { alignSelf: 'stretch', height: 7, marginTop: 7 },
  fade: { position: 'absolute', top: 0, bottom: 0, width: 52 },
  spotlight: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    left: '50%',
    width: SPOT_W,
    marginLeft: -SPOT_W / 2,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderColor: colors.marigold,
    backgroundColor: colors.marigoldTint,
    opacity: 0.5,
    shadowColor: colors.marigold,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 16,
    shadowOpacity: 0.6,
    elevation: 6,
  },
  spotInner: { flex: 1 },
  markerTop: {
    position: 'absolute',
    top: -10,
    left: '50%',
    marginLeft: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 11,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.clay,
  },
  markerBottom: {
    position: 'absolute',
    bottom: -10,
    left: '50%',
    marginLeft: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 11,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colors.clay,
  },
  hint: { ...type.caption, textAlign: 'center' },

  // Reveal stage
  avatarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: space.sm,
    width: RAY_RING,
    height: RAY_RING,
  },
  rays: {
    position: 'absolute',
    width: RAY_RING,
    height: RAY_RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ray: {
    position: 'absolute',
    width: 3,
    height: RAY_RING / 2.6,
    borderRadius: 2,
    opacity: 0.5,
  },
  glow: { position: 'absolute', width: 156, height: 156, borderRadius: 78 },
  rarityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  rarityDot: { width: 8, height: 8, borderRadius: 4 },
  rarityText: { ...type.caption, fontFamily: type.bodyStrong.fontFamily },
  name: { ...type.h1, textAlign: 'center' },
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
