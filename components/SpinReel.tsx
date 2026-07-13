import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { colors, radius } from '@/lib/theme';
import { rarityMeta, RARITY_ORDER } from '@/lib/rewards';
import Avatar, { type EquippedCosmetics } from './Avatar';
import type { CosmeticRarity } from '@/types';

// ---------------------------------------------------------------------------
// SpinReel — a CS:GO-style case-unboxing strip. Presentational: the parent
// resolves the reward server-side, then calls `ref.spin(winner)`; the reel
// builds a long strip of decoys with the winner planted near the end, scrolls
// fast then eases to rest with the winner centered under a fixed marker, and
// fires `onSettled`. It never decides the rarity — like the old wheel, it only
// animates to a result that's already been drawn.
//
// While idle (before a spin) it slowly drifts the full pool past the marker so
// the player can preview everything they could win.
// ---------------------------------------------------------------------------

export type ReelItem = {
  /** Stable per-tile key; the won item's id when this tile is the winner. */
  id: string;
  rarity: CosmeticRarity;
  /** Base animal drawn in the tile. */
  animalKey: string;
  /** Worn cosmetic for cosmetic tiles ({ [slot]: key }); omitted for animals. */
  equipped?: EquippedCosmetics;
};

export type SpinReelHandle = { spin: (winner: ReelItem) => void };

const BAND_H = 112;
const TILE_W = 84; // per-tile horizontal stride (tile + its margins)
const AVATAR = 60;

const STRIP_LEN = 56; // total tiles built per spin
const WIN_INDEX = 50; // winner lands here; the trailing decoys keep it off-edge

const IDLE_SPEED = 38; // px/sec — the slow preview drift
const SPIN_MS = 4200;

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

const SpinReel = forwardRef<
  SpinReelHandle,
  { pool: ReelItem[]; onSettled?: () => void }
>(({ pool, onSettled }, ref) => {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const ticking = useSharedValue(false); // only buzz on the real spin, not idle
  const [viewportW, setViewportW] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'spin'>('idle');
  const [spinStrip, setSpinStrip] = useState<ReelItem[]>([]);
  const spinSeq = useRef(0);
  const [spinTick, setSpinTick] = useState(0);
  const lastHaptic = useRef(0);

  // The idle preview repeats the whole pool enough times to fill the band plus
  // one extra cycle, so a one-cycle scroll loops back seamlessly.
  const cycle = pool.length;
  const idleStrip = useMemo(() => {
    if (!cycle) return [];
    const need = viewportW ? Math.ceil(viewportW / TILE_W) + cycle : cycle * 2;
    const reps = Math.max(2, Math.ceil(need / cycle));
    return Array.from({ length: reps * cycle }, (_, i) => pool[i % cycle]);
  }, [pool, cycle, viewportW]);

  const strip = phase === 'spin' ? spinStrip : idleStrip;

  // Haptic "tick" each time a new tile crosses the marker during a spin,
  // throttled so the fast phase doesn't spam; it thins out as the strip slows.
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

  // Idle drift: slowly loop the pool past the marker while waiting for a spin.
  useEffect(() => {
    if (phase !== 'idle') return;
    if (reduceMotion || !viewportW || !cycle) {
      cancelAnimation(x);
      x.value = 0;
      return;
    }
    const loopDist = cycle * TILE_W;
    cancelAnimation(x);
    x.value = 0;
    x.value = withRepeat(
      withTiming(-loopDist, { duration: (loopDist / IDLE_SPEED) * 1000, easing: Easing.linear }),
      -1,
      false
    );
    return () => cancelAnimation(x);
  }, [phase, viewportW, cycle, pool, reduceMotion, x]);

  // The fast spin to the planted winner — runs once the spin strip is committed.
  useEffect(() => {
    if (spinTick === 0 || !viewportW) return;
    const jitter = (Math.random() - 0.5) * TILE_W * 0.6;
    const dest = viewportW / 2 - (WIN_INDEX * TILE_W + TILE_W / 2) + jitter;
    cancelAnimation(x);
    x.value = 0;
    ticking.value = true;
    x.value = withTiming(
      dest,
      { duration: SPIN_MS, easing: Easing.bezier(0.12, 0.7, 0.1, 1) },
      (finished) => {
        ticking.value = false;
        if (finished) runOnJS(handleSettled)();
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinTick]);

  const handleSettled = () => {
    onSettled?.();
    // Hold on the winner briefly (the reveal modal covers the reel), then drift.
    setTimeout(() => setPhase('idle'), 700);
  };

  useImperativeHandle(ref, () => ({
    spin(winner: ReelItem) {
      setSpinStrip(buildStrip(pool, winner));
      setPhase('spin');
      spinSeq.current += 1;
      setSpinTick(spinSeq.current);
    },
  }));

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const edge = colors.paperRaised;
  const edgeClear = 'rgba(251, 246, 236, 0)'; // paperRaised, alpha 0

  return (
    <View style={styles.wrap} onLayout={(e) => setViewportW(e.nativeEvent.layout.width)}>
      <View style={styles.band}>
        <Animated.View style={[styles.row, rowStyle]}>
          {strip.map((it, i) => (
            <Tile key={`${phase}-${spinTick}-${i}`} item={it} />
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

      {/* Fixed center marker the winning tile comes to rest under. */}
      <View style={styles.marker} pointerEvents="none">
        <View style={styles.markerTriangleTop} />
        <View style={styles.markerLine} />
        <View style={styles.markerTriangleBottom} />
      </View>
    </View>
  );
});

SpinReel.displayName = 'SpinReel';
export default SpinReel;

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'stretch',
    height: BAND_H,
    justifyContent: 'center',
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
    width: TILE_W - 12,
    paddingTop: 6,
    alignItems: 'center',
    borderRadius: radius.sm,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  rarityBar: { alignSelf: 'stretch', height: 6, marginTop: 6 },
  fade: { position: 'absolute', top: 0, bottom: 0, width: 44 },
  marker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 16,
    marginLeft: -8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  markerLine: { flex: 1, width: 2.5, backgroundColor: colors.clay },
  markerTriangleTop: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.clay,
  },
  markerTriangleBottom: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colors.clay,
  },
});
