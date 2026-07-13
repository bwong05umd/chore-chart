import { useCallback, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { RARITY_ORDER } from '@/lib/rewards';
import type { EquippedCosmetics } from '@/components/Avatar';
import { COSMETIC_KEYS } from '@/components/avatars/cosmetics';
import type { CosmeticRarity } from '@/types';

// ---------------------------------------------------------------------------
// useAvatar — the avatar closet. Loads the full animal + avatar-cosmetic
// catalogs and the caller's ownership, merges them into pickable lists, and
// exposes select/equip mutations. Selecting an animal or equipping a cosmetic
// flips the `selected` / `equipped` flag, clearing whatever shared the slot
// first (mirrors the user_cosmetics.equipped pattern from migration 06).
// ---------------------------------------------------------------------------

export type AnimalChoice = {
  animalId: string;
  key: string;
  name: string;
  rarity: CosmeticRarity;
  owned: boolean;
  selected: boolean;
};

export type CosmeticChoice = {
  cosmeticId: string;
  key: string;
  name: string;
  rarity: CosmeticRarity;
  slot: string;
  owned: boolean;
  equipped: boolean;
};

type AnimalCat = { id: string; key: string; name: string; rarity: CosmeticRarity };
type CosmeticCat = { id: string; key: string; name: string; rarity: CosmeticRarity; slot: string };

const byRarity = (a: { rarity: CosmeticRarity }, b: { rarity: CosmeticRarity }) =>
  RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);

// The Animals grid is ordered by rarity (commons first, legendaries last).
const animalRank = (a: { key: string; rarity: CosmeticRarity }) =>
  RARITY_ORDER.indexOf(a.rarity);

export function useAvatar() {
  const { user } = useAuth();
  const uid = user?.id ?? '';

  const [animalCat, setAnimalCat] = useState<AnimalCat[]>([]);
  const [cosmeticCat, setCosmeticCat] = useState<CosmeticCat[]>([]);
  const [ownedAnimals, setOwnedAnimals] = useState<Map<string, boolean>>(new Map()); // animal_id -> selected
  const [ownedCosmetics, setOwnedCosmetics] = useState<Map<string, boolean>>(new Map()); // cosmetic_id -> equipped
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!uid) return;
    const [animals, cosmetics, uAnimals, uCosmetics] = await Promise.all([
      supabase.from('animals').select('id, key, name, rarity'),
      supabase.from('cosmetics').select('id, key, name, rarity, slot').eq('target', 'avatar'),
      supabase.from('user_animals').select('animal_id, selected').eq('user_id', uid),
      supabase.from('user_cosmetics').select('cosmetic_id, equipped').eq('user_id', uid),
    ]);

    setAnimalCat((animals.data ?? []) as AnimalCat[]);
    // Only keep cosmetics that have a drawn layer — this drops the empty-slot
    // placeholder rows (hat_none, face_smile, bg_cream, …) that would otherwise
    // show as a locked "bare avatar" chip, and any retired slot (outfits).
    setCosmeticCat(
      ((cosmetics.data ?? []) as CosmeticCat[]).filter((c) => COSMETIC_KEYS.includes(c.key))
    );
    setOwnedAnimals(new Map((uAnimals.data ?? []).map((r) => [r.animal_id, r.selected])));
    setOwnedCosmetics(new Map((uCosmetics.data ?? []).map((r) => [r.cosmetic_id, r.equipped])));
    setLoading(false);
  }, [uid]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const animals: AnimalChoice[] = useMemo(
    () =>
      animalCat
        .map((a) => ({
          animalId: a.id,
          key: a.key,
          name: a.name,
          rarity: a.rarity,
          owned: ownedAnimals.has(a.id),
          selected: ownedAnimals.get(a.id) === true,
        }))
        .sort((x, y) => animalRank(x) - animalRank(y)),
    [animalCat, ownedAnimals]
  );

  const cosmeticsBySlot: Record<string, CosmeticChoice[]> = useMemo(() => {
    const out: Record<string, CosmeticChoice[]> = {};
    for (const c of [...cosmeticCat].sort(byRarity)) {
      const choice: CosmeticChoice = {
        cosmeticId: c.id,
        key: c.key,
        name: c.name,
        rarity: c.rarity,
        slot: c.slot,
        owned: ownedCosmetics.has(c.id),
        equipped: ownedCosmetics.get(c.id) === true,
      };
      (out[c.slot] ??= []).push(choice);
    }
    return out;
  }, [cosmeticCat, ownedCosmetics]);

  const selectedAnimalKey = useMemo(
    () => animals.find((a) => a.selected)?.key ?? animals.find((a) => a.owned)?.key ?? 'dog',
    [animals]
  );

  const equipped: EquippedCosmetics = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of cosmeticCat) {
      if (ownedCosmetics.get(c.id) === true) map[c.slot] = c.key;
    }
    return map as EquippedCosmetics;
  }, [cosmeticCat, ownedCosmetics]);

  const selectAnimal = useCallback(
    async (animalId: string) => {
      if (!uid || ownedAnimals.get(animalId) === true) return;
      // Optimistic: exactly one selected.
      setOwnedAnimals((prev) => {
        const next = new Map<string, boolean>();
        prev.forEach((_, id) => next.set(id, id === animalId));
        return next;
      });
      await supabase.from('user_animals').update({ selected: false }).eq('user_id', uid).eq('selected', true);
      await supabase.from('user_animals').update({ selected: true }).eq('user_id', uid).eq('animal_id', animalId);
    },
    [uid, ownedAnimals]
  );

  const equipCosmetic = useCallback(
    async (cosmeticId: string) => {
      if (!uid || !ownedCosmetics.has(cosmeticId)) return;
      const slot = cosmeticCat.find((c) => c.id === cosmeticId)?.slot;
      if (!slot) return;
      const sameSlotIds = cosmeticCat
        .filter((c) => c.slot === slot && ownedCosmetics.has(c.id))
        .map((c) => c.id);

      setOwnedCosmetics((prev) => {
        const next = new Map(prev);
        sameSlotIds.forEach((id) => next.set(id, id === cosmeticId));
        return next;
      });
      await supabase.from('user_cosmetics').update({ equipped: false }).eq('user_id', uid).in('cosmetic_id', sameSlotIds);
      await supabase.from('user_cosmetics').update({ equipped: true }).eq('user_id', uid).eq('cosmetic_id', cosmeticId);
    },
    [uid, ownedCosmetics, cosmeticCat]
  );

  const unequip = useCallback(
    async (slot: string) => {
      if (!uid) return;
      const sameSlotIds = cosmeticCat
        .filter((c) => c.slot === slot && ownedCosmetics.has(c.id))
        .map((c) => c.id);
      if (sameSlotIds.length === 0) return;
      setOwnedCosmetics((prev) => {
        const next = new Map(prev);
        sameSlotIds.forEach((id) => next.set(id, false));
        return next;
      });
      await supabase.from('user_cosmetics').update({ equipped: false }).eq('user_id', uid).in('cosmetic_id', sameSlotIds);
    },
    [uid, ownedCosmetics, cosmeticCat]
  );

  return {
    loading,
    selectedAnimalKey,
    equipped,
    animals,
    cosmeticsBySlot,
    selectAnimal,
    equipCosmetic,
    unequip,
    reload: load,
  };
}
