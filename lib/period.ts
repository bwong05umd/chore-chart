// Client mirror of the SQL period_start_for(): the anchor date of a chore's
// current cadence period. Weekly snaps to Monday (matching Postgres
// date_trunc('week', ...)). Used to decide whether a chore is done this period.

import type { Cadence } from '@/types';

export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function periodStartFor(cadence: Cadence, base: Date = new Date()): string {
  if (cadence === 'daily') return isoDate(base);
  // Monday of the current week.
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const offset = (d.getDay() + 6) % 7; // 0 = Monday … 6 = Sunday
  d.setDate(d.getDate() - offset);
  return isoDate(d);
}

/** Every distinct period anchor we might need to check today (daily + weekly). */
export function activePeriodStarts(base: Date = new Date()): string[] {
  return [periodStartFor('daily', base), periodStartFor('weekly', base)];
}
