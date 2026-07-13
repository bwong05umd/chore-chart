import { useCallback, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { isoDate } from '@/lib/period';
import type { Cadence } from '@/types';

// ---------------------------------------------------------------------------
// The "Finished" log — a read over chore_completions. Completed chores leave the
// live Chart after a short linger (see chart.tsx); this is where they land, so
// the house can browse everything that's been done. No schema change: the
// completion log already exists.
//
// Retention: only the last 14 days are shown. A nightly pg_cron job
// (prune_old_completions, see migrations) deletes older rows server-side; we
// apply the same cutoff here so the window holds immediately between runs.
// Attribution (who finished what) is preserved for everything inside the window.
// ---------------------------------------------------------------------------

const RETENTION_DAYS = 14;

export type FinishedItem = {
  id: string; // completion id
  choreId: string;
  title: string;
  icon: string;
  cadence: Cadence;
  completedByName: string;
  completedByMe: boolean;
  completedAt: string; // ISO timestamp
};

/** Completions bucketed by the local day they were marked done. */
export type FinishedGroup = {
  key: string; // YYYY-MM-DD
  label: string; // "Today" · "Yesterday" · "Mon, Jun 21"
  items: FinishedItem[];
};

type CompletionRow = {
  id: string;
  chore_id: string;
  completed_at: string;
  completed_by: string;
  chores: { title: string; icon: string | null; cadence: Cadence } | null;
  profiles: { display_name: string | null } | null;
};

function groupLabel(key: string): string {
  const today = isoDate(new Date());
  const yesterday = isoDate(new Date(Date.now() - 86_400_000));
  if (key === today) return 'Today';
  if (key === yesterday) return 'Yesterday';
  // key is a local YYYY-MM-DD; anchor at midnight local for a stable weekday.
  return new Date(`${key}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function useFinished() {
  const { user } = useAuth();
  const { householdId } = useHousehold();
  const meId = user?.id ?? '';

  const [rows, setRows] = useState<CompletionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!householdId) return;
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000).toISOString();
    const { data } = await supabase
      .from('chore_completions')
      .select(
        'id, chore_id, completed_at, completed_by, chores(title, icon, cadence), profiles(display_name)'
      )
      .eq('household_id', householdId)
      .gte('completed_at', cutoff)
      .order('completed_at', { ascending: false })
      .limit(200);
    setRows((data ?? []) as CompletionRow[]);
    setLoading(false);
  }, [householdId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const groups: FinishedGroup[] = useMemo(() => {
    const byDay = new Map<string, FinishedItem[]>();
    for (const r of rows) {
      if (!r.chores) continue; // chore deleted — skip the orphaned completion
      const key = isoDate(new Date(r.completed_at));
      const item: FinishedItem = {
        id: r.id,
        choreId: r.chore_id,
        title: r.chores.title,
        icon: r.chores.icon ?? '',
        cadence: r.chores.cadence,
        completedByName:
          r.completed_by === meId ? 'You' : r.profiles?.display_name ?? 'Someone',
        completedByMe: r.completed_by === meId,
        completedAt: r.completed_at,
      };
      const bucket = byDay.get(key);
      if (bucket) bucket.push(item);
      else byDay.set(key, [item]);
    }
    // rows already come newest-first, so insertion order of keys is descending.
    return Array.from(byDay, ([key, items]) => ({ key, label: groupLabel(key), items }));
  }, [rows, meId]);

  const total = rows.length;

  return { loading, groups, total, reload: load };
}
