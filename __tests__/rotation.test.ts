import {
  buildRota,
  dayLabel,
  isCoveringNow,
  myTurns,
  ownerAtOffset,
  weekLabel,
  weekRangeLabel,
  weeksToShow,
  type RotationChore,
  type TurnOwner,
} from '@/lib/rotation';

// Dates are built with the local-time `new Date(y, monthIndex, day)` constructor
// for the same reason period.test.ts does — see the note at the top of that file.
//
// Wed 29 Jul 2026 is the fixed "today" throughout; its Monday anchor is Jul 27.
const TODAY = new Date(2026, 6, 29);
const THIS_MONDAY = '2026-07-27';

const NAMES: Record<string, string> = { a: 'Ada', b: 'Ben', c: 'Cleo' };
const ME = 'b';

const ownerOf = (id: string | null): TurnOwner => ({
  id,
  name: id ? (NAMES[id] ?? 'Member') : 'Unassigned',
  isMe: id === ME,
});

function chore(over: Partial<RotationChore> = {}): RotationChore {
  return {
    id: 'chore-1',
    title: 'Trash',
    icon: 'trash',
    cadence: 'weekly',
    currentAssignee: 'a',
    rotationOrder: ['a', 'b', 'c'],
    rotationIndex: 0,
    currentPeriodStart: THIS_MONDAY,
    ...over,
  };
}

describe('ownerAtOffset', () => {
  it('returns the person the index points at for offset 0', () => {
    expect(ownerAtOffset(chore(), 0)).toBe('a');
  });

  it('steps one person per period', () => {
    expect(ownerAtOffset(chore(), 1)).toBe('b');
    expect(ownerAtOffset(chore(), 2)).toBe('c');
  });

  it('wraps around the end of the order', () => {
    expect(ownerAtOffset(chore(), 3)).toBe('a');
    expect(ownerAtOffset(chore(), 7)).toBe('b');
  });

  it('counts backward for negative offsets', () => {
    expect(ownerAtOffset(chore(), -1)).toBe('c');
    expect(ownerAtOffset(chore(), -4)).toBe('c');
  });

  it('tolerates a stored index past the end of the order', () => {
    // A housemate leaving can shrink rotation_order under a larger index.
    expect(ownerAtOffset(chore({ rotationIndex: 11 }), 0)).toBe('c');
  });

  it('returns null when there is no rotation', () => {
    expect(ownerAtOffset(chore({ rotationOrder: [] }), 0)).toBeNull();
  });

  it('never moves for a one-person rotation', () => {
    const solo = chore({ rotationOrder: ['a'] });
    expect(ownerAtOffset(solo, 0)).toBe('a');
    expect(ownerAtOffset(solo, 5)).toBe('a');
  });
});

describe('isCoveringNow', () => {
  it('is false when the holder is the scheduled person', () => {
    expect(isCoveringNow(chore({ currentAssignee: 'a' }))).toBe(false);
  });

  it('is true when someone else was reassigned in', () => {
    expect(isCoveringNow(chore({ currentAssignee: 'c' }))).toBe(true);
  });

  it('is false when nobody holds it', () => {
    expect(isCoveringNow(chore({ currentAssignee: null }))).toBe(false);
  });
});

describe('weeksToShow', () => {
  it('shows four weeks for short rotations', () => {
    expect(weeksToShow([chore({ rotationOrder: ['a', 'b'] })])).toBe(4);
  });

  it('stretches so a long rotation comes full circle', () => {
    expect(weeksToShow([chore({ rotationOrder: ['a', 'b', 'c', 'd', 'e', 'f'] })])).toBe(6);
  });

  it('caps at eight weeks', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => String(i));
    expect(weeksToShow([chore({ rotationOrder: twelve })])).toBe(8);
  });

  it('handles an empty chore list', () => {
    expect(weeksToShow([])).toBe(4);
  });
});

describe('weekRangeLabel', () => {
  it('drops the repeated month inside a single month', () => {
    expect(weekRangeLabel('2026-08-03')).toBe('Aug 3 – 9');
  });

  it('names both months when the week straddles one', () => {
    expect(weekRangeLabel(THIS_MONDAY)).toBe('Jul 27 – Aug 2');
  });

  it('straddles a year boundary', () => {
    expect(weekRangeLabel('2026-12-28')).toBe('Dec 28 – Jan 3');
  });
});

describe('weekLabel', () => {
  it('names the first two weeks and leaves the rest to the date range', () => {
    expect(weekLabel(0)).toBe('This week');
    expect(weekLabel(1)).toBe('Next week');
    expect(weekLabel(2)).toBe('');
  });
});

describe('dayLabel', () => {
  const today = '2026-07-29';

  it('names today and tomorrow', () => {
    expect(dayLabel('2026-07-29', today)).toBe('Today');
    expect(dayLabel('2026-07-30', today)).toBe('Tomorrow');
  });

  it('falls back to weekday and date further out', () => {
    expect(dayLabel('2026-08-05', today)).toBe('We, Aug 5');
  });
});

describe('buildRota — weekly cadence', () => {
  const weeks = buildRota([chore()], ownerOf, TODAY);

  it('starts at the current Monday', () => {
    expect(weeks[0].weekStart).toBe(THIS_MONDAY);
    expect(weeks[0].label).toBe('This week');
    expect(weeks[0].rangeLabel).toBe('Jul 27 – Aug 2');
  });

  it('advances one person per week and wraps', () => {
    const owners = weeks.map((w) => {
      const row = w.rows[0];
      return row.kind === 'weekly' ? row.owner.name : null;
    });
    expect(owners).toEqual(['Ada', 'Ben', 'Cleo', 'Ada']);
  });

  it('flags me on my own week', () => {
    const row = weeks[1].rows[0];
    expect(row.kind === 'weekly' && row.owner.isMe).toBe(true);
  });

  it('shows the cover on the current week without derailing the rotation', () => {
    const covered = buildRota([chore({ currentAssignee: 'c' })], ownerOf, TODAY);
    const now = covered[0].rows[0];
    const next = covered[1].rows[0];
    expect(now.kind === 'weekly' && now.owner.name).toBe('Cleo');
    expect(now.kind === 'weekly' && now.isCover).toBe(true);
    // The rotation itself is untouched: Ben is still up next.
    expect(next.kind === 'weekly' && next.owner.name).toBe('Ben');
    expect(next.kind === 'weekly' && next.isCover).toBe(false);
  });

  it('resolves a chore whose anchor is already several weeks stale', () => {
    // Belt and braces: the server resolves the pointer, but the derivation must
    // still land on the right person if it reads a lagging row.
    const stale = chore({ currentPeriodStart: '2026-07-06' }); // 3 weeks back
    const rota = buildRota([stale], ownerOf, TODAY);
    const row = rota[0].rows[0];
    expect(row.kind === 'weekly' && row.owner.name).toBe('Ada');
  });
});

describe('buildRota — daily cadence', () => {
  const daily = chore({
    id: 'chore-2',
    title: 'Dishes',
    cadence: 'daily',
    rotationOrder: ['a', 'b'],
    currentPeriodStart: '2026-07-29',
  });
  const weeks = buildRota([daily], ownerOf, TODAY);

  it('lays out seven day cells per week', () => {
    const row = weeks[0].rows[0];
    expect(row.kind).toBe('daily');
    expect(row.kind === 'daily' && row.days.map((d) => d.dayLabel)).toEqual([
      'Mo',
      'Tu',
      'We',
      'Th',
      'Fr',
      'Sa',
      'Su',
    ]);
  });

  it('leaves days already gone unattributed', () => {
    const row = weeks[0].rows[0];
    if (row.kind !== 'daily') throw new Error('expected a daily row');
    expect(row.days.slice(0, 2).map((d) => d.owner)).toEqual([null, null]);
    expect(row.days[2].owner?.name).toBe('Ada');
  });

  it('marks today', () => {
    const row = weeks[0].rows[0];
    if (row.kind !== 'daily') throw new Error('expected a daily row');
    expect(row.days.filter((d) => d.isToday).map((d) => d.date)).toEqual(['2026-07-29']);
  });

  it('alternates a two-person rotation day by day', () => {
    const row = weeks[0].rows[0];
    if (row.kind !== 'daily') throw new Error('expected a daily row');
    expect(row.days.slice(2).map((d) => d.owner?.name)).toEqual([
      'Ada',
      'Ben',
      'Ada',
      'Ben',
      'Ada',
    ]);
  });

  it('carries the rotation across the week boundary', () => {
    const row = weeks[1].rows[0];
    if (row.kind !== 'daily') throw new Error('expected a daily row');
    // Sun Aug 2 was Ada, so Mon Aug 3 is Ben.
    expect(row.days[0].owner?.name).toBe('Ben');
  });
});

describe('buildRota — edge cases', () => {
  it('skips chores with an empty rotation', () => {
    const weeks = buildRota([chore({ rotationOrder: [] })], ownerOf, TODAY);
    expect(weeks[0].rows).toEqual([]);
  });

  it('returns weeks even when there are no chores', () => {
    const weeks = buildRota([], ownerOf, TODAY);
    expect(weeks).toHaveLength(4);
    expect(weeks.every((w) => w.rows.length === 0)).toBe(true);
  });
});

describe('myTurns', () => {
  it('picks out only my turns, in date order', () => {
    const weekly = chore(); // Ada, Ben, Cleo, Ada → Ben is week 1
    const daily = chore({
      id: 'chore-2',
      title: 'Dishes',
      cadence: 'daily',
      rotationOrder: ['a', 'b'],
      currentPeriodStart: '2026-07-29',
    });
    const turns = myTurns(buildRota([weekly, daily], ownerOf, TODAY), TODAY);

    expect(turns.every((t) => t.title === 'Trash' || t.title === 'Dishes')).toBe(true);
    // Thu Jul 30 (Dishes) comes before the Aug 3 Trash week.
    expect(turns[0]).toMatchObject({ title: 'Dishes', date: '2026-07-30', whenLabel: 'Tomorrow' });

    const dates = turns.map((t) => t.date);
    expect([...dates].sort()).toEqual(dates);
  });

  it('labels a weekly turn by its week', () => {
    const turns = myTurns(buildRota([chore()], ownerOf, TODAY), TODAY);
    expect(turns[0]).toMatchObject({ date: '2026-08-03', whenLabel: 'Next week' });
  });

  it('is empty when no turn belongs to me', () => {
    const notMine = chore({ rotationOrder: ['a', 'c'] });
    expect(myTurns(buildRota([notMine], ownerOf, TODAY), TODAY)).toEqual([]);
  });
});
