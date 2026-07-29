// Derives the household rota — who has each rotating chore, this period and for
// several periods ahead.
//
// Nothing here is stored. A rotation is fully determined by (rotation_order,
// rotation_index, cadence, current_period_start), so every future turn is a
// pure function of the chore row. That means the rota can never go stale
// against the settings: reorder the rotation or add a housemate and the whole
// forward schedule re-derives on the next render, with no rows to migrate.
//
// The *current* pointer is advanced server-side by resolve_rotations() (see
// supabase/migrations/20260729120000_rotation_resolution.sql). Callers must let
// that run before reading rotation_index, or offset 0 will describe a period
// that has already passed.

import { addPeriods, isoDate, parseIsoDate, periodStartFor, periodsBetween } from '@/lib/period';
import type { Cadence } from '@/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_INITIALS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** How many weeks the rota looks ahead, unless a longer rotation needs more. */
const MIN_WEEKS = 4;
const MAX_WEEKS = 8;

export type RotationChore = {
  id: string;
  title: string;
  icon: string;
  cadence: Cadence;
  currentAssignee: string | null;
  rotationOrder: string[];
  rotationIndex: number;
  currentPeriodStart: string;
};

export type TurnOwner = {
  id: string | null;
  name: string;
  isMe: boolean;
};

/** One rotating chore's owner for a whole week (weekly cadence). */
export type WeeklyRow = {
  kind: 'weekly';
  choreId: string;
  title: string;
  icon: string;
  owner: TurnOwner;
  /** Someone was reassigned onto this period without moving the rotation on. */
  isCover: boolean;
};

export type DayCell = {
  date: string;
  dayLabel: string;
  /** Null for days already gone — we don't claim a past we can't verify. */
  owner: TurnOwner | null;
  isToday: boolean;
};

/** One rotating chore across the seven days of a week (daily cadence). */
export type DailyRow = {
  kind: 'daily';
  choreId: string;
  title: string;
  icon: string;
  days: DayCell[];
};

export type RotaRow = WeeklyRow | DailyRow;

export type RotaWeek = {
  weekStart: string;
  /** "This week" / "Next week", or '' when the range label stands alone. */
  label: string;
  /** "Jul 27 – Aug 2" */
  rangeLabel: string;
  rows: RotaRow[];
};

/** A single upcoming turn of mine, for the "Me" lens. */
export type MyTurn = {
  choreId: string;
  title: string;
  icon: string;
  cadence: Cadence;
  /** Sort key + dedupe key: the ISO date the turn begins. */
  date: string;
  /** "This week" / "Tomorrow" / "Wed, Aug 5" */
  whenLabel: string;
};

// ---------------------------------------------------------------------------
// Core arithmetic
// ---------------------------------------------------------------------------

/**
 * Whose turn it is `offset` periods after the chore's current period.
 * offset 0 is now, 1 is next, and negatives look backward. The double modulo
 * keeps negative offsets (and any out-of-range stored index) inside the array.
 */
export function ownerAtOffset(chore: RotationChore, offset: number): string | null {
  const len = chore.rotationOrder.length;
  if (len === 0) return null;
  const i = (((chore.rotationIndex + offset) % len) + len) % len;
  return chore.rotationOrder[i];
}

/**
 * True when the person holding the chore right now isn't the person the
 * rotation points at — i.e. someone was reassigned in to cover this period.
 * The rotation itself is left alone, so next period resumes as scheduled.
 */
export function isCoveringNow(chore: RotationChore): boolean {
  const scheduled = ownerAtOffset(chore, 0);
  return (
    chore.currentAssignee !== null && scheduled !== null && chore.currentAssignee !== scheduled
  );
}

/** How many weeks the rota should span to show every rotation come full circle. */
export function weeksToShow(chores: RotationChore[]): number {
  const longest = chores.reduce((n, c) => Math.max(n, c.rotationOrder.length), 0);
  return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, longest));
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

/** "Jul 27 – Aug 2" — the month is repeated only when the week straddles one. */
export function weekRangeLabel(weekStartIso: string): string {
  const start = parseIsoDate(weekStartIso);
  const end = parseIsoDate(addPeriods('daily', weekStartIso, 6));
  const startLabel = `${MONTHS[start.getMonth()]} ${start.getDate()}`;
  const endLabel =
    start.getMonth() === end.getMonth()
      ? `${end.getDate()}`
      : `${MONTHS[end.getMonth()]} ${end.getDate()}`;
  return `${startLabel} – ${endLabel}`;
}

export function weekLabel(offset: number): string {
  if (offset === 0) return 'This week';
  if (offset === 1) return 'Next week';
  return '';
}

/** "Today" / "Tomorrow" / "Wed, Aug 5" for a daily turn. */
export function dayLabel(iso: string, todayIso: string): string {
  const delta = periodsBetween('daily', todayIso, iso);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  const d = parseIsoDate(iso);
  return `${DAY_INITIALS[(d.getDay() + 6) % 7]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

// ---------------------------------------------------------------------------
// Building the rota
// ---------------------------------------------------------------------------

/**
 * Builds the week-by-week rota. Weekly chores get one owner per week; daily
 * chores get a seven-tile strip, since their rotation turns over every day.
 */
export function buildRota(
  chores: RotationChore[],
  ownerOf: (id: string | null) => TurnOwner,
  base: Date = new Date()
): RotaWeek[] {
  const todayIso = isoDate(base);
  const thisWeek = periodStartFor('weekly', base);
  const weeks: RotaWeek[] = [];

  for (let w = 0; w < weeksToShow(chores); w += 1) {
    const weekStart = addPeriods('weekly', thisWeek, w);
    const rows: RotaRow[] = [];

    for (const chore of chores) {
      if (chore.rotationOrder.length === 0) continue;

      if (chore.cadence === 'weekly') {
        const offset = periodsBetween('weekly', chore.currentPeriodStart, weekStart);
        const covering = offset === 0 && isCoveringNow(chore);
        rows.push({
          kind: 'weekly',
          choreId: chore.id,
          title: chore.title,
          icon: chore.icon,
          owner: ownerOf(covering ? chore.currentAssignee : ownerAtOffset(chore, offset)),
          isCover: covering,
        });
        continue;
      }

      const days: DayCell[] = [];
      for (let d = 0; d < 7; d += 1) {
        const date = addPeriods('daily', weekStart, d);
        const past = periodsBetween('daily', todayIso, date) < 0;
        const offset = periodsBetween('daily', chore.currentPeriodStart, date);
        const covering = offset === 0 && isCoveringNow(chore);
        days.push({
          date,
          dayLabel: DAY_INITIALS[d],
          isToday: date === todayIso,
          owner: past
            ? null
            : ownerOf(covering ? chore.currentAssignee : ownerAtOffset(chore, offset)),
        });
      }
      rows.push({ kind: 'daily', choreId: chore.id, title: chore.title, icon: chore.icon, days });
    }

    weeks.push({
      weekStart,
      label: weekLabel(w),
      rangeLabel: weekRangeLabel(weekStart),
      rows,
    });
  }

  return weeks;
}

/**
 * Flattens the rota down to just my turns, in date order — the "when am I next
 * up" question the rota mostly gets opened for. Derived from the same weeks so
 * the two lenses can never disagree.
 */
export function myTurns(weeks: RotaWeek[], base: Date = new Date()): MyTurn[] {
  const todayIso = isoDate(base);
  const turns: MyTurn[] = [];

  for (const week of weeks) {
    for (const row of week.rows) {
      if (row.kind === 'weekly') {
        if (!row.owner.isMe) continue;
        turns.push({
          choreId: row.choreId,
          title: row.title,
          icon: row.icon,
          cadence: 'weekly',
          date: week.weekStart,
          whenLabel: week.label || week.rangeLabel,
        });
        continue;
      }
      for (const day of row.days) {
        if (!day.owner?.isMe) continue;
        turns.push({
          choreId: row.choreId,
          title: row.title,
          icon: row.icon,
          cadence: 'daily',
          date: day.date,
          whenLabel: dayLabel(day.date, todayIso),
        });
      }
    }
  }

  return turns.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
