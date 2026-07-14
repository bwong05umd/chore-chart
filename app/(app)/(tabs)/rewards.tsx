import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, layout, radius, shadow, space, type } from '@/lib/theme';
import { rarityMeta, type SpinReward } from '@/lib/rewards';
import { useAvatar, type CosmeticChoice } from '@/hooks/useAvatar';
import { useAccessorySpin } from '@/hooks/useAccessorySpin';
import { useAnimalSpin, STREAK_PER_SPIN } from '@/hooks/useAnimalSpin';
import { useShop } from '@/hooks/useShop';
import { useStreakRestore } from '@/hooks/useStreakRestore';
import Avatar from '@/components/Avatar';
import PaperBackground from '@/components/PaperBackground';
import PulseDot from '@/components/PulseDot';
import SectionHeader from '@/components/SectionHeader';
import ShopSheet from '@/components/ShopSheet';
import SkeletonCard from '@/components/SkeletonCard';
import SpinModal from '@/components/SpinModal';
import SpinReel, { type ReelItem } from '@/components/SpinReel';

// The slots a player customizes, in render order. Labels for the closet.
const SLOTS: { slot: string; label: string }[] = [
  { slot: 'hat', label: 'Hats' },
  { slot: 'face', label: 'Glasses' },
  { slot: 'accessory', label: 'Accessories' },
  { slot: 'background', label: 'Backgrounds' },
];

function cooldownLabel(next: Date): string {
  const ms = Math.max(0, next.getTime() - Date.now());
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function RewardsScreen() {
  const {
    loading: avatarLoading,
    selectedAnimalKey,
    equipped,
    animals,
    cosmeticsBySlot,
    selectAnimal,
    equipCosmetic,
    unequip,
    reload: reloadAvatar,
  } = useAvatar();
  const accessory = useAccessorySpin();
  const animal = useAnimalSpin();
  const shop = useShop();
  const restore = useStreakRestore();

  // Snapshot of the banked-spin count at the moment a spin pack is purchased, so
  // the post-purchase poll can tell when the webhook's grant has landed.
  const spinBaseline = useRef(0);

  // The inline reel is a passive "what you can win" teaser; the actual spin +
  // confetti reveal happens in the SpinModal popup once a reward is resolved.
  // A tab toggle picks which pool ("accessory" cosmetics or "animal" friends)
  // the next spin draws from.
  const pendingReward = useRef<SpinReward | null>(null);
  const [wheelTab, setWheelTab] = useState<'accessory' | 'animal'>('accessory');
  const [spinning, setSpinning] = useState(false);
  const [reward, setReward] = useState<SpinReward | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      reloadAvatar();
      accessory.reload(); // refresh the 24h cooldown when returning to the tab
      animal.reload(); // streak/banked spins may have changed on the Chart
      restore.reload(); // a streak may have broken since last view
    }, [reloadAvatar, accessory.reload, animal.reload, restore.reload])
  );

  // Buy 5 spins: capture the current balance, purchase, then the hook polls
  // getSpins until it climbs above the baseline (the webhook has fulfilled).
  const onBuySpins = useCallback(async () => {
    spinBaseline.current = animal.spinsAvailable;
    const result = await shop.buySpins(async () => {
      const now = await animal.getSpins();
      return now > spinBaseline.current;
    });
    if (result.status === 'error') Alert.alert('Purchase failed', result.message);
  }, [animal, shop]);

  // Buy a streak restore: purchase, then poll until the streak is no longer
  // restorable. Refresh the streak-derived UI afterward.
  const onBuyRestore = useCallback(async () => {
    const result = await shop.buyStreakRestore(restore.confirmRestored);
    if (result.status === 'success') {
      animal.reload();
      restore.reload();
    } else if (result.status === 'error') {
      Alert.alert('Restore failed', result.message);
    }
  }, [animal, restore, shop]);

  // Candidate tiles for the active tab — drift past on the inline preview reel
  // and seed the popup's spin strip, where the resolved winner is planted.
  const reelPool: ReelItem[] = useMemo(() => {
    if (wheelTab === 'animal') {
      return animals.map((a) => ({ id: a.animalId, rarity: a.rarity, animalKey: a.key }));
    }
    return Object.values(cosmeticsBySlot)
      .flat()
      .map((c) => ({
        id: c.cosmeticId,
        rarity: c.rarity,
        animalKey: selectedAnimalKey,
        equipped: { [c.slot]: c.key } as ReelItem['equipped'],
      }));
  }, [wheelTab, animals, cosmeticsBySlot, selectedAnimalKey]);

  // Whether the active wheel's entire pool is already owned. When true we retire
  // the Spin button so a player can't burn a banked animal spin (or their daily
  // cosmetic spin) on an empty draw — instead we show a "collection complete"
  // celebration. The two wheels are independent: finishing the closet says
  // nothing about the animal collection, and vice versa.
  const allAnimalsOwned = useMemo(
    () => animals.length > 0 && animals.every((a) => a.owned),
    [animals]
  );
  const allCosmeticsOwned = useMemo(() => {
    const all = Object.values(cosmeticsBySlot).flat();
    return all.length > 0 && all.every((c) => c.owned);
  }, [cosmeticsBySlot]);
  const collectionComplete = wheelTab === 'accessory' ? allCosmeticsOwned : allAnimalsOwned;

  // Fired by the modal once the spin lands (or is skipped): the won item is now
  // owned server-side, so refresh the closet and banked-spin count.
  const onSettled = useCallback(async () => {
    await reloadAvatar();
    animal.reload();
    setSpinning(false);
  }, [reloadAvatar, animal.reload]);

  // Spin orchestration: resolve the reward server-side, then open the popup which
  // owns the spin animation and confetti reveal.
  const runSpin = useCallback(
    async (doSpin: () => Promise<SpinReward>) => {
      if (spinning) return;
      setSpinning(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      try {
        const result = await doSpin();
        pendingReward.current = result;
        setReward(result);
        setModalVisible(true);
      } catch {
        // Already spun / none banked (server-enforced) or network error.
        setSpinning(false);
      }
    },
    [spinning]
  );

  const onSpin = useCallback(() => {
    if (collectionComplete) return; // nothing left to win on this wheel
    if (wheelTab === 'accessory') {
      if (accessory.canSpin) runSpin(accessory.spin);
    } else {
      if (animal.canSpin) runSpin(animal.spin);
    }
  }, [
    collectionComplete,
    wheelTab,
    accessory.canSpin,
    accessory.spin,
    animal.canSpin,
    animal.spin,
    runSpin,
  ]);

  const onEquip = useCallback(async () => {
    const r = pendingReward.current;
    if (r && r.kind === 'animal') {
      const a = animals.find((x) => x.key === r.key);
      if (a) await selectAnimal(a.animalId);
    } else if (r && r.kind === 'cosmetic') {
      const c = Object.values(cosmeticsBySlot).flat().find((x) => x.key === r.key);
      if (c) await equipCosmetic(c.cosmeticId);
    }
    setModalVisible(false);
  }, [animals, cosmeticsBySlot, selectAnimal, equipCosmetic]);

  const loading = avatarLoading || accessory.loading || animal.loading;

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.overline}>Spin to Win</Text>
            <Text style={styles.title}>Rewards</Text>
          </View>

          {/* One wheel, two pools — a tab toggle picks which to draw from. */}
          <View style={styles.wheelCard}>
            <View style={styles.tabs}>
              <Pressable
                style={[styles.tab, wheelTab === 'accessory' && styles.tabActive]}
                onPress={() => setWheelTab('accessory')}
                disabled={spinning}
              >
                <MaterialCommunityIcons
                  name="hat-fedora"
                  size={16}
                  color={wheelTab === 'accessory' ? colors.onClay : colors.inkSoft}
                />
                <Text style={[styles.tabText, wheelTab === 'accessory' && styles.tabTextActive]}>
                  Cosmetics
                </Text>
                {accessory.canSpin && (
                  <View style={styles.tabDot}>
                    <PulseDot size={10} color={colors.marigold} ringColor={colors.paperRaised} />
                  </View>
                )}
              </Pressable>
              <Pressable
                style={[styles.tab, wheelTab === 'animal' && styles.tabActive]}
                onPress={() => setWheelTab('animal')}
                disabled={spinning}
              >
                <MaterialCommunityIcons
                  name="paw"
                  size={16}
                  color={wheelTab === 'animal' ? colors.onClay : colors.inkSoft}
                />
                <Text style={[styles.tabText, wheelTab === 'animal' && styles.tabTextActive]}>
                  Animals
                </Text>
                {animal.canSpin && (
                  <View style={styles.tabDot}>
                    <PulseDot size={10} color={colors.marigold} ringColor={colors.paperRaised} />
                  </View>
                )}
              </Pressable>
            </View>

            <SpinReel pool={reelPool} />

            {collectionComplete ? (
              <View style={styles.complete}>
                <MaterialCommunityIcons name="trophy" size={16} color={colors.marigoldDeep} />
                <Text style={styles.completeText}>
                  {wheelTab === 'accessory' ? 'Every cosmetic collected' : 'Every animal collected'}
                </Text>
              </View>
            ) : wheelTab === 'accessory' ? (
              accessory.canSpin ? (
                <Pressable
                  style={[styles.spinBtn, spinning && styles.spinBtnDisabled]}
                  onPress={onSpin}
                  disabled={spinning}
                >
                  <MaterialCommunityIcons name="star-four-points" size={18} color={colors.onClay} />
                  <Text style={styles.spinText}>{spinning ? 'Spinning…' : 'Spin'}</Text>
                </Pressable>
              ) : (
                <View style={styles.cooldown}>
                  <MaterialCommunityIcons name="clock-outline" size={16} color={colors.inkSoft} />
                  <Text style={styles.cooldownText}>
                    Next spin in {cooldownLabel(accessory.nextSpinAt)}
                  </Text>
                </View>
              )
            ) : animal.canSpin ? (
              <Pressable
                style={[styles.spinBtn, spinning && styles.spinBtnDisabled]}
                onPress={onSpin}
                disabled={spinning}
              >
                <MaterialCommunityIcons name="paw" size={18} color={colors.onClay} />
                <Text style={styles.spinText}>
                  {spinning
                    ? 'Spinning…'
                    : animal.isFirstSpin
                      ? 'Meet your first animal'
                      : animal.spinsAvailable > 1
                        ? `Spin (${animal.spinsAvailable})`
                        : 'Spin'}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.cooldown}>
                <MaterialCommunityIcons name="fire" size={16} color={colors.inkSoft} />
                <Text style={styles.cooldownText}>
                  {animal.daysToNextSpin} more day{animal.daysToNextSpin === 1 ? '' : 's'} to a spin
                </Text>
              </View>
            )}

            <Text style={styles.wheelHint}>
              {collectionComplete
                ? wheelTab === 'accessory'
                  ? "Your closet is complete — you've unlocked every cosmetic. Nothing left to win here!"
                  : "You've befriended every animal. What a legend — the whole crew is yours!"
                : wheelTab === 'accessory'
                  ? 'Win a hat, glasses, or accessory — one free spin every 24 hours.'
                  : animal.isFirstSpin
                    ? 'Welcome! Spin to meet your first animal friend.'
                    : `Win a new animal — earn a spin for every ${STREAK_PER_SPIN}-day chore streak.`}
            </Text>
          </View>

          {loading ? (
            <View style={{ gap: space.md, marginTop: space.xl }}>
              <SkeletonCard height={196} />
              <SkeletonCard height={112} />
            </View>
          ) : (
            <>
              {/* Your avatar */}
              <SectionHeader title="Your Avatar" />
              <View style={styles.avatarCard}>
                <Avatar animalKey={selectedAnimalKey} equipped={equipped} size={150} />
                <Text style={styles.avatarName}>
                  {animals.find((a) => a.selected)?.name ?? 'Dog'}
                </Text>
              </View>

              {/* Animals */}
              <SectionHeader
                title="Animals"
                count={animals.filter((a) => a.owned).length}
              />
              <View style={styles.grid}>
                {animals.map((a) => (
                  <Pressable
                    key={a.animalId}
                    style={[styles.cell, a.selected && styles.cellActive]}
                    disabled={!a.owned}
                    onPress={() => selectAnimal(a.animalId)}
                  >
                    <View style={!a.owned && styles.locked}>
                      <Avatar animalKey={a.key} size={62} />
                    </View>
                    {!a.owned && (
                      <View style={styles.lockBadge}>
                        <MaterialCommunityIcons name="lock" size={13} color={colors.inkSoft} />
                      </View>
                    )}
                    <View style={styles.cellMetaRow}>
                      <View style={[styles.rarityDot, { backgroundColor: rarityMeta(a.rarity).color }]} />
                      <Text style={styles.cellLabel} numberOfLines={1}>
                        {a.owned ? a.name : rarityMeta(a.rarity).label}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>

              {/* Cosmetics by slot */}
              {SLOTS.map(({ slot, label }) => {
                const items = cosmeticsBySlot[slot];
                if (!items || items.length === 0) return null;
                const noneActive = !equipped[slot as keyof typeof equipped];
                return (
                  <View key={slot}>
                    <SectionHeader
                      title={label}
                      count={items.filter((c) => c.owned).length}
                    />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.row}
                    >
                      <Pressable
                        style={[styles.cell, noneActive && styles.cellActive]}
                        onPress={() => unequip(slot)}
                      >
                        <Avatar animalKey={selectedAnimalKey} size={56} />
                        <Text style={styles.cellLabel}>None</Text>
                      </Pressable>
                      {items.map((c: CosmeticChoice) => (
                        <Pressable
                          key={c.cosmeticId}
                          style={[styles.cell, c.equipped && styles.cellActive]}
                          disabled={!c.owned}
                          onPress={() => equipCosmetic(c.cosmeticId)}
                        >
                          <View style={!c.owned && styles.locked}>
                            <Avatar
                              animalKey={selectedAnimalKey}
                              equipped={{ [slot]: c.key } as Record<string, string>}
                              size={56}
                            />
                          </View>
                          {!c.owned && (
                            <View style={styles.lockBadge}>
                              <MaterialCommunityIcons name="lock" size={13} color={colors.inkSoft} />
                            </View>
                          )}
                          <View style={styles.cellMetaRow}>
                            <View
                              style={[styles.rarityDot, { backgroundColor: rarityMeta(c.rarity).color }]}
                            />
                            <Text style={styles.cellLabel} numberOfLines={1}>
                              {c.owned ? c.name : 'Locked'}
                            </Text>
                          </View>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                );
              })}
            </>
          )}

          {/* Shop — buy spins / restore a broken streak (in-app purchase). */}
          <ShopSheet
            available={shop.available}
            spinsPrice={shop.spinsPrice}
            restorePrice={shop.restorePrice}
            restorable={restore.restorable}
            restoreStreak={restore.streak}
            purchasing={shop.purchasing}
            onBuySpins={onBuySpins}
            onBuyRestore={onBuyRestore}
          />

          <View style={{ height: space.xxxl }} />
        </ScrollView>
      </SafeAreaView>

      <SpinModal
        visible={modalVisible}
        wheel={wheelTab}
        pool={reelPool}
        reward={reward}
        previewAnimalKey={selectedAnimalKey}
        onSettled={onSettled}
        onEquip={onEquip}
        onClose={() => setModalVisible(false)}
      />
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: layout.screenGutter, paddingTop: space.sm },
  header: { marginTop: space.sm, marginBottom: space.lg },
  overline: { ...type.overline, marginBottom: 2 },
  title: { ...type.display },
  wheelCard: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.xl,
    alignItems: 'center',
    gap: space.md,
    marginBottom: space.lg,
    ...shadow.card,
  },
  tabs: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: space.xs,
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.paperSunken,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  tabActive: { backgroundColor: colors.clay, ...shadow.press },
  tabDot: {
    position: 'absolute',
    top: 4,
    right: 8,
  },
  tabText: { ...type.label, color: colors.inkSoft, fontFamily: type.bodyStrong.fontFamily },
  tabTextActive: { color: colors.onClay },
  spinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.clay,
    paddingVertical: 13,
    paddingHorizontal: 40,
    borderRadius: radius.pill,
    ...shadow.press,
  },
  spinBtnDisabled: { opacity: 0.6 },
  spinText: { ...type.bodyStrong, color: colors.onClay },
  cooldown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.paperSunken,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
  },
  cooldownText: { ...type.label, color: colors.inkSoft },
  complete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.marigoldTint,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
  },
  completeText: {
    ...type.label,
    color: colors.marigoldDeep,
    fontFamily: type.bodyStrong.fontFamily,
  },
  wheelHint: { ...type.caption, textAlign: 'center' },
  avatarCard: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.xl,
    alignItems: 'center',
    gap: space.md,
    ...shadow.card,
  },
  avatarName: { ...type.h1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  row: { gap: space.md, paddingVertical: 2, paddingRight: space.lg },
  cell: {
    width: 78,
    alignItems: 'center',
    gap: 4,
    padding: space.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.paperRaised,
  },
  cellActive: { borderColor: colors.clay, backgroundColor: colors.clayTint },
  locked: { opacity: 0.4 },
  lockBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellLabel: { ...type.caption, fontSize: 11, textAlign: 'center' },
  cellMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  rarityDot: { width: 7, height: 7, borderRadius: 4 },
});
