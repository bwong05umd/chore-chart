import { useCallback, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { buildRota, myTurns, type RotationChore, type TurnOwner } from '@/lib/rotation';
import type { AssignmentType, Cadence } from '@/types';

// ---------------------------------------------------------------------------
// Data for the Rota screen: who has each rotating chore, now and ahead.
//
// Loading order matters. resolve_rotations() must land *before* the chores are
// read, because the whole schedule is derived forward from rotation_index — if
// the pointer is still sitting on a period that has already ended, every row
// below it is off by one. See lib/rotation.ts.
// ---------------------------------------------------------------------------

export type FixedChore = {
  id: string;
  title: string;
  icon: string;
  cadence: Cadence;
  ownerName: string;
  ownerIsMe: boolean;
};

type ChoreRow = {
  id: string;
  title: string;
  icon: string | null;
  cadence: Cadence;
  assignment_type: AssignmentType;
  current_assignee: string | null;
  rotation_order: string[];
  rotation_index: number;
  current_period_start: string;
};

export function useRota() {
  const { user } = useAuth();
  const { householdId } = useHousehold();
  const meId = user?.id ?? '';

  const [rows, setRows] = useState<ChoreRow[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!householdId) return;

    // Catch the household up before reading — see the note above.
    await supabase.rpc('resolve_rotations', { p_household_id: householdId });

    const [membersRes, choresRes] = await Promise.all([
      supabase
        .from('household_members')
        .select('user_id, profiles(display_name)')
        .eq('household_id', householdId),
      supabase
        .from('chores')
        .select(
          'id, title, icon, cadence, assignment_type, current_assignee, rotation_order, rotation_index, current_period_start'
        )
        .eq('household_id', householdId)
        .eq('is_active', true)
        .order('created_at', { ascending: true }),
    ]);

    const map = new Map<string, string>();
    (membersRes.data ?? []).forEach((r) => {
      const prof = r.profiles as { display_name: string | null } | null;
      map.set(r.user_id, prof?.display_name ?? 'Member');
    });
    setNames(map);
    setRows((choresRes.data ?? []) as ChoreRow[]);
    setLoading(false);
  }, [householdId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const ownerOf = useCallback(
    (id: string | null): TurnOwner => ({
      id,
      name: id ? (names.get(id) ?? 'Someone') : 'Unassigned',
      isMe: id === meId && id !== null,
    }),
    [names, meId]
  );

  const rotating: RotationChore[] = useMemo(
    () =>
      rows
        .filter((c) => c.assignment_type === 'rotating' && c.rotation_order.length > 0)
        .map((c) => ({
          id: c.id,
          title: c.title,
          icon: c.icon ?? '',
          cadence: c.cadence,
          currentAssignee: c.current_assignee,
          rotationOrder: c.rotation_order,
          rotationIndex: c.rotation_index,
          currentPeriodStart: c.current_period_start,
        })),
    [rows]
  );

  const weeks = useMemo(() => buildRota(rotating, ownerOf), [rotating, ownerOf]);
  const turns = useMemo(() => myTurns(weeks), [weeks]);

  // Shown once at the foot of the rota so the screen answers "who does what"
  // in full, without letting always-the-same-person chores repeat every week.
  const fixed: FixedChore[] = useMemo(
    () =>
      rows
        .filter((c) => c.assignment_type === 'fixed' && c.current_assignee)
        .map((c) => ({
          id: c.id,
          title: c.title,
          icon: c.icon ?? '',
          cadence: c.cadence,
          ownerName: names.get(c.current_assignee!) ?? 'Someone',
          ownerIsMe: c.current_assignee === meId,
        })),
    [rows, names, meId]
  );

  return {
    loading,
    weeks,
    myTurns: turns,
    fixed,
    hasRotating: rotating.length > 0,
    memberCount: names.size,
    reload: load,
  };
}
