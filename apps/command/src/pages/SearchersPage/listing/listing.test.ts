import type { Participant } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { participants, polygonA } from '../../../mission/fixtures';
import { filterSearchers, NO_AREA, NO_FILTERS, sortSearchers, type Filters } from '.';

const [dana, michal] = participants as [Participant, Participant];
const nobody: ReadonlySet<string> = new Set();
const names = (list: Participant[]) => list.map((p) => p.name);
const filtered = (filters: Partial<Filters>, query = '', sos = nobody) =>
  names(filterSearchers([dana, michal], query, { ...NO_FILTERS, ...filters }, { sos, outside: nobody }));

describe('searchers listing', () => {
  it('filters by name, status and area', () => {
    expect(filtered({}, ' דנה ')).toEqual([dana.name]);
    expect(filtered({ status: 'available' })).toEqual([michal.name]);
    expect(filtered({ area: polygonA.id })).toEqual([dana.name]);
    expect(filtered({ area: NO_AREA })).toEqual([michal.name]);
  });

  it('hides a searcher with no battery only once the battery range is narrowed', () => {
    const silent = { ...michal, battery: null };
    const run = (filters: Filters) => filterSearchers([silent], '', filters, { sos: nobody, outside: nobody }).length;
    expect(run(NO_FILTERS)).toBe(1);
    expect(run({ ...NO_FILTERS, battery: [-Infinity, 50] })).toBe(0);
  });

  it('never hides a searcher with an active SOS, and lists them first', () => {
    const sos = new Set([michal.id]);
    expect(filtered({ status: 'searching' }, 'דנה', sos)).toEqual([dana.name, michal.name]);
    expect(names(sortSearchers([dana, michal], 'state', true, sos))).toEqual([michal.name, dana.name]);
  });

  it('keeps searchers with no value last in both directions', () => {
    const full = { ...dana, battery: { level: 90, measuredAt: '2026-10-03T12:00:00.000Z' } };
    const silent = { ...michal, battery: null };
    for (const ascending of [true, false]) {
      expect(names(sortSearchers([silent, full], 'battery', ascending, nobody))).toEqual([dana.name, michal.name]);
    }
  });

  it('asks about connectivity, GPS and battery only of those searching', () => {
    const bad = { offline: true, gpsUnavailableSince: '2026-10-03T12:00:00.000Z' };
    const battery = { level: 5, measuredAt: '2026-10-03T12:00:00.000Z' };
    const searching = { ...dana, ...bad, battery };
    const waiting = { ...michal, ...bad, battery };
    for (const attention of ['offline', 'gps', 'battery'] as const) {
      const found = filterSearchers(
        [searching, waiting],
        '',
        { ...NO_FILTERS, attention },
        { sos: nobody, outside: nobody },
      );
      expect(names(found)).toEqual([dana.name]);
    }
    const out = filterSearchers(
      [dana, michal],
      '',
      { ...NO_FILTERS, attention: 'outside' },
      { sos: nobody, outside: new Set([michal.id]) },
    );
    expect(names(out)).toEqual([michal.name]);
  });
});
