import {
  activePeriodStarts,
  addPeriods,
  isoDate,
  parseIsoDate,
  periodStartFor,
  periodsBetween,
} from '@/lib/period';

// All dates are built with `new Date(year, monthIndex, day)` — the local-time
// constructor — so these assertions are deterministic regardless of the
// machine's timezone. (Never `new Date('2026-01-05')`, which parses as UTC and
// can land on the previous day west of Greenwich.) The functions under test
// use the local getFullYear/getMonth/getDate getters, matching that intent:
// "today" is the user's calendar day, not a UTC instant.

describe('isoDate', () => {
  it('formats a date as YYYY-MM-DD', () => {
    expect(isoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('zero-pads single-digit months and days', () => {
    expect(isoDate(new Date(2026, 8, 9))).toBe('2026-09-09');
  });

  it('handles a two-digit month and day', () => {
    expect(isoDate(new Date(2026, 11, 25))).toBe('2026-12-25');
  });
});

describe('periodStartFor — daily', () => {
  it('returns the calendar day itself', () => {
    expect(periodStartFor('daily', new Date(2026, 6, 6))).toBe('2026-07-06');
  });
});

describe('periodStartFor — weekly (snaps to Monday)', () => {
  // The week of 2026-01-05: Mon Jan 5 … Sun Jan 11.
  it('returns the same day when base is a Monday', () => {
    expect(periodStartFor('weekly', new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('snaps a mid-week day back to Monday', () => {
    // Wednesday Jan 7.
    expect(periodStartFor('weekly', new Date(2026, 0, 7))).toBe('2026-01-05');
  });

  it('treats Sunday as the end of the Monday-anchored week, not the start', () => {
    // Sunday Jan 11 belongs to the week that began Monday Jan 5.
    expect(periodStartFor('weekly', new Date(2026, 0, 11))).toBe('2026-01-05');
  });

  it('crosses a month boundary backward', () => {
    // Sunday Feb 1 2026 → Monday Jan 26 2026.
    expect(periodStartFor('weekly', new Date(2026, 1, 1))).toBe('2026-01-26');
  });

  it('crosses a year boundary backward', () => {
    // Thursday Jan 1 2026 → Monday Dec 29 2025.
    expect(periodStartFor('weekly', new Date(2026, 0, 1))).toBe('2025-12-29');
  });
});

describe('activePeriodStarts', () => {
  it('returns the daily and weekly anchors for the given day', () => {
    // Wednesday Jan 7 2026: daily is itself, weekly snaps to Monday Jan 5.
    expect(activePeriodStarts(new Date(2026, 0, 7))).toEqual(['2026-01-07', '2026-01-05']);
  });
});

describe('parseIsoDate', () => {
  it('round-trips through isoDate', () => {
    expect(isoDate(parseIsoDate('2026-07-29'))).toBe('2026-07-29');
  });

  it('parses as a local calendar date, not UTC', () => {
    // `new Date('2026-07-29')` is midnight UTC, which is Jul 28 in the Americas.
    // Reading the local getters must still give back Jul 29 everywhere.
    const d = parseIsoDate('2026-07-29');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 6, 29]);
  });
});

describe('addPeriods', () => {
  it('steps one day per period for a daily cadence', () => {
    expect(addPeriods('daily', '2026-07-29', 3)).toBe('2026-08-01');
  });

  it('steps seven days per period for a weekly cadence', () => {
    expect(addPeriods('weekly', '2026-07-27', 2)).toBe('2026-08-10');
  });

  it('goes backward for a negative count', () => {
    expect(addPeriods('weekly', '2026-07-27', -1)).toBe('2026-07-20');
  });

  it('is a no-op for zero', () => {
    expect(addPeriods('daily', '2026-07-29', 0)).toBe('2026-07-29');
  });

  it('crosses a year boundary', () => {
    expect(addPeriods('daily', '2026-12-30', 3)).toBe('2027-01-02');
  });
});

describe('periodsBetween', () => {
  it('counts whole days for a daily cadence', () => {
    expect(periodsBetween('daily', '2026-07-27', '2026-07-29')).toBe(2);
  });

  it('counts whole weeks for a weekly cadence', () => {
    expect(periodsBetween('weekly', '2026-07-06', '2026-07-27')).toBe(3);
  });

  it('is negative when the target precedes the anchor', () => {
    expect(periodsBetween('daily', '2026-07-29', '2026-07-27')).toBe(-2);
  });

  it('is zero for the same anchor', () => {
    expect(periodsBetween('weekly', '2026-07-27', '2026-07-27')).toBe(0);
  });

  it('survives a DST transition (a 23-hour day must not lose a period)', () => {
    // US DST springs forward on Sun 8 Mar 2026 — the week Mon 2 → Mon 9 Mar is
    // 167 hours, not 168, so a naive ms/86400000 would floor to 6 days.
    expect(periodsBetween('daily', '2026-03-02', '2026-03-09')).toBe(7);
    expect(periodsBetween('weekly', '2026-03-02', '2026-03-09')).toBe(1);
  });
});
