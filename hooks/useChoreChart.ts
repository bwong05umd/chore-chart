import { useCallback, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { periodStartFor } from '@/lib/period';
import { ownerAtOffset } from '@/lib/rotation';
import type { AssignmentType, Cadence, MeterMood } from '@/types';
import type { ChoreStatus } from '@/lib/choreStatus';

// ---------------------------------------------------------------------------
// View models the Chore Chart screen renders, derived from live Supabase rows.
// ---------------------------------------------------------------------------

export type Member = { id: string; name: string };

export type ChoreView = {
  id: string;
  title: string;
  icon: string;
  cadence: Cadence;
  assignmentType: AssignmentType;
  status: ChoreStatus;
  ownerId: string | null;
  ownerName: string | null;
  ownerIsMe: boolean;
  nextOwnerName: string | null;
  mine: boolean;
  completedByName: string | null;
};

export type ClaimableView = {
  id: string;
  title: string;
  icon: string;
  cadence: Cadence;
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

export function useChoreChart() {
  const { user } = useAuth();
  const { household, householdId } = useHousehold();
  const meId = user?.id ?? '';

  const [members, setMembers] = useState<Member[]>([]);
  const [rows, setRows] = useState<ChoreRow[]>([]);
  // key `${chore_id}|${period_start}` -> completer user id. Presence = done.
  const [completions, setCompletions] = useState<Map<string, string>>(new Map());
  const [meterValue, setMeterValue] = useState(50);
  const [meterMood, setMeterMood] = useState<MeterMood>('content');
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);

  const nameOf = useCallback(
    (id: string | null): string | null => {
      if (!id) return null;
      if (id === meId) return members.find((m) => m.id === id)?.name ?? 'You';
      return members.find((m) => m.id === id)?.name ?? 'Someone';
    },
    [members, meId]
  );

  const load = useCallback(async () => {
    if (!householdId) return;

    // Hand rotating chores to whoever is up before reading them. Rotation is
    // resolved lazily rather than by a cron, so this is what actually makes the
    // handover happen — a household that hasn't opened the app in three weeks
    // catches up here, in one step. Must precede the chores select.
    await supabase.rpc('resolve_rotations', { p_household_id: householdId });

    const [membersRes, choresRes, meterRes, streakRes] = await Promise.all([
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
      supabase
        .from('house_meter')
        .select('value, mood')
        .eq('household_id', householdId)
        .maybeSingle(),
      supabase
        .from('streaks')
        .select('current_streak')
        .eq('household_id', householdId)
        .eq('user_id', meId)
        .maybeSingle(),
    ]);

    const memberList: Member[] = (membersRes.data ?? []).map((r) => {
      const prof = r.profiles as { display_name: string | null } | null;
      return {
        id: r.user_id,
        name: prof?.display_name ?? 'Member',
      };
    });
    setMembers(memberList);

    const choreRows = (choresRes.data ?? []) as ChoreRow[];
    setRows(choreRows);

    // Which chores are done for their current period, and by whom?
    const periods = Array.from(new Set(choreRows.map((c) => periodStartFor(c.cadence))));
    const map = new Map<string, string>();
    if (choreRows.length > 0) {
      const { data: comps } = await supabase
        .from('chore_completions')
        .select('chore_id, period_start, completed_by')
        .eq('household_id', householdId)
        .in('period_start', periods);
      (comps ?? []).forEach((c) => map.set(`${c.chore_id}|${c.period_start}`, c.completed_by));
    }
    setCompletions(map);

    if (meterRes.data) {
      setMeterValue(meterRes.data.value);
      setMeterMood(meterRes.data.mood);
    }
    setStreak(streakRes.data?.current_streak ?? 0);
    setLoading(false);
  }, [householdId, meId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // -- Derived view models -------------------------------------------------

  const toView = useCallback(
    (c: ChoreRow): ChoreView => {
      const period = periodStartFor(c.cadence);
      const completerId = completions.get(`${c.id}|${period}`) ?? null;
      const done = completerId !== null;

      // "Next" comes off rotation_index, not off whoever currently holds the
      // chore. Those differ when someone was reassigned in to cover: the cover
      // takes this period only, and the rotation resumes as scheduled. Shares
      // lib/rotation.ts with the Rota screen so the two can't drift apart.
      let nextOwnerName: string | null = null;
      if (c.assignment_type === 'rotating' && c.rotation_order.length > 0) {
        nextOwnerName = nameOf(
          ownerAtOffset(
            {
              id: c.id,
              title: c.title,
              icon: c.icon ?? '',
              cadence: c.cadence,
              currentAssignee: c.current_assignee,
              rotationOrder: c.rotation_order,
              rotationIndex: c.rotation_index,
              currentPeriodStart: c.current_period_start,
            },
            1
          )
        );
      }

      return {
        id: c.id,
        title: c.title,
        icon: c.icon ?? '',
        cadence: c.cadence,
        assignmentType: c.assignment_type,
        status: done ? 'done' : 'pending',
        ownerId: c.current_assignee,
        ownerName: nameOf(c.current_assignee),
        ownerIsMe: c.current_assignee === meId,
        nextOwnerName,
        mine: c.current_assignee === meId,
        completedByName: nameOf(completerId),
      };
    },
    [completions, nameOf, meId]
  );

  const isUnclaimed = (c: ChoreRow) =>
    c.assignment_type === 'claimable' && c.current_assignee === null;

  const chores: ChoreView[] = useMemo(
    () => rows.filter((c) => !isUnclaimed(c)).map(toView),
    [rows, toView]
  );

  const upForGrabs: ClaimableView[] = useMemo(
    () =>
      rows.filter(isUnclaimed).map((c) => ({
        id: c.id,
        title: c.title,
        icon: c.icon ?? '',
        cadence: c.cadence,
      })),
    [rows]
  );

  // -- Actions -------------------------------------------------------------

  const completeChore = useCallback(
    async (id: string) => {
      const row = rows.find((c) => c.id === id);
      if (!row) return;
      const key = `${id}|${periodStartFor(row.cadence)}`;
      // optimistic — record me as the completer
      setCompletions((prev) => new Map(prev).set(key, meId));
      setMeterValue((v) => Math.min(100, v + 4));

      const { data, error } = await supabase.rpc('complete_chore', { p_chore_id: id });
      if (error) {
        load(); // revert to truth
        return;
      }
      if (data) {
        setMeterValue(data.value);
        setMeterMood(data.mood);
      }
      // refresh streak in the background
      supabase
        .from('streaks')
        .select('current_streak')
        .eq('household_id', householdId!)
        .eq('user_id', meId)
        .maybeSingle()
        .then(({ data: s }) => s && setStreak(s.current_streak));
    },
    [rows, load, householdId, meId]
  );

  const undoChore = useCallback(
    async (id: string) => {
      const row = rows.find((c) => c.id === id);
      if (!row) return;
      const key = `${id}|${periodStartFor(row.cadence)}`;
      setCompletions((prev) => {
        const next = new Map(prev);
        next.delete(key);
        return next;
      });
      setMeterValue((v) => Math.max(0, v - 4));

      const { data, error } = await supabase.rpc('uncomplete_chore', { p_chore_id: id });
      if (error) {
        load();
        return;
      }
      if (data) {
        setMeterValue(data.value);
        setMeterMood(data.mood);
      }
    },
    [rows, load]
  );

  const claimChore = useCallback(
    async (id: string) => {
      // optimistic: take ownership locally
      setRows((prev) => prev.map((c) => (c.id === id ? { ...c, current_assignee: meId } : c)));
      const { error } = await supabase
        .from('chores')
        .update({ current_assignee: meId })
        .eq('id', id)
        .is('current_assignee', null);
      if (error) load();
    },
    [meId, load]
  );

  const reassignChore = useCallback(
    async (id: string, memberId: string) => {
      setRows((prev) => prev.map((c) => (c.id === id ? { ...c, current_assignee: memberId } : c)));
      const { error } = await supabase
        .from('chores')
        .update({ current_assignee: memberId })
        .eq('id', id);
      if (error) load();
    },
    [load]
  );

  return {
    loading,
    houseName: household?.name ?? 'Your House',
    joinCode: household?.join_code ?? '',
    meterValue,
    meterMood,
    members,
    meId,
    streak,
    chores,
    upForGrabs,
    reload: load,
    completeChore,
    undoChore,
    claimChore,
    reassignChore,
  };
}
