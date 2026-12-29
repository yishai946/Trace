import { describe, expect, it } from 'vitest';
import { areaNumber, filterAreas, liveFilters, NO_FILTERS, rangeBounds, sortAreas, withRange } from '.';
import { participants, polygonA, polygonB } from '../../../mission/fixtures';
import { polygonRoster } from '../../../mission/polygonRoster';

const rows = polygonRoster(
  [
    { ...polygonA, name: 'פוליגון 10', coverage: 80 },
    { ...polygonB, name: '2 · צפון' },
    { ...polygonB, id: 'c', name: 'ואדי' },
  ],
  participants,
);
const priorities = new Map([
  [polygonA.id, { initial: 0.1, current: 0.1, density: 0.5 }],
  [polygonB.id, { initial: 0.4, current: 0.4, density: 0.1 }],
]);
const names = (list: typeof rows) => list.map((row) => row.polygon.name);
const sorted = (sort: Parameters<typeof sortAreas>[1], ascending: boolean) =>
  names(sortAreas(rows, sort, ascending, priorities));

describe('areaNumber', () => {
  it('reads the number of new and old names, and none from a custom one', () => {
    expect([areaNumber('7 · צפון סולם'), areaNumber('פוליגון 12'), areaNumber('ואדי 3')]).toEqual([7, 12, null]);
  });
});

describe('sortAreas', () => {
  it('sorts by number either way, keeping the unnumbered last', () => {
    expect(sorted('number', true)).toEqual(['2 · צפון', 'פוליגון 10', 'ואדי']);
    expect(sorted('number', false)).toEqual(['פוליגון 10', '2 · צפון', 'ואדי']);
  });

  it('sorts by status, probability and density', () => {
    expect(sorted('status', true)[0]).toBe('פוליגון 10');
    expect(sorted('poa', false)).toEqual(['2 · צפון', 'פוליגון 10', 'ואדי']);
    expect(sorted('density', false)).toEqual(['פוליגון 10', '2 · צפון', 'ואדי']);
  });
});

describe('filterAreas', () => {
  const filtered = (query: string, filters = NO_FILTERS) => names(filterAreas(rows, query, filters, priorities));

  it('narrows by name, status and ranges together', () => {
    expect(filtered(' צפון ')).toEqual(['2 · צפון']);
    expect(filtered('', { ...NO_FILTERS, status: 'active' })).toEqual(['פוליגון 10']);
    const bounds = rangeBounds(rows, priorities);
    expect(filtered('', withRange(NO_FILTERS, 'coverage', [50, 100], bounds.coverage))).toEqual(['פוליגון 10']);
    expect(filtered('', withRange(NO_FILTERS, 'assigned', [0, 0], bounds.assigned))).toEqual(['2 · צפון', 'ואדי']);
  });

  it('drops a full range, and leaves the open end of a range without a limit', () => {
    const narrowed = withRange(NO_FILTERS, 'poa', [5, 40], [0, 40]);
    expect(narrowed.ranges.poa).toEqual([5, Infinity]);
    expect(withRange(narrowed, 'poa', [0, 40], [0, 40]).ranges).toEqual({});
  });
});

describe('liveFilters', () => {
  const bounds = rangeBounds(rows, priorities);

  it('keeps a range inside bounds that shrank', () => {
    const live = liveFilters({ status: '', ranges: { assigned: [9, Infinity] } }, bounds, true);
    expect(live.ranges.assigned).toEqual([bounds.assigned[1], bounds.assigned[1]]);
  });

  it('drops the probability ranges while there is no map', () => {
    expect(liveFilters({ status: '', ranges: { poa: [5, 9], density: [1, 2] } }, bounds, false).ranges).toEqual({});
  });
});
