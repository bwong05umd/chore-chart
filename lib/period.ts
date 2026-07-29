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

/**
 * Inverse of isoDate: parse `YYYY-MM-DD` as a *local* calendar date.
 * Never `new Date(iso)` — that parses as UTC and lands on the previous day
 * west of Greenwich, which would shift every period anchor by one.
 */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Advance an ISO period anchor by `n` whole periods of the given cadence. */
export function addPeriods(cadence: Cadence, iso: string, n: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + n * (cadence === 'weekly' ? 7 : 1));
  return isoDate(d);
}

/**
 * Whole periods from one anchor to another; negative if `to` precedes `from`.
 * Rounding the millisecond delta to whole days first keeps DST transitions
 * (a 23- or 25-hour day) from shaving a period off the count.
 */
export function periodsBetween(cadence: Cadence, fromIso: string, toIso: string): number {
  const ms = parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime();
  const days = Math.round(ms / 86_400_000);
  return cadence === 'weekly' ? Math.round(days / 7) : days;
}
