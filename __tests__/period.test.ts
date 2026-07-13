import { isoDate, periodStartFor, activePeriodStarts } from '@/lib/period';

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
