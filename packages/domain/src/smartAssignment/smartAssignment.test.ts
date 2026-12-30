import { describe, expect, it } from 'vitest';
import { smartAssignment, teamSizeOf, type PlanArea, type PlanSearcher } from '.';
import { bestMatching } from './matching';

const now = new Date('2026-12-30T12:00:00Z');
const area = (id: string, patch: Partial<PlanArea> = {}): PlanArea => ({
  id,
  traits: { slope: { meanDeg: 4, maxDeg: 9 }, landCover: 'grass' },
  probability: 0.3,
  scanMinutes: 200,
  others: { count: 0, firstAiders: 0 },
  ...patch,
});
const searcher = (callsign: number, patch: Partial<PlanSearcher> = {}): PlanSearcher => ({
  id: `s${callsign}`,
  callsign,
  profile: null,
  areaId: null,
  taskStatus: null,
  ended: false,
  offline: false,
  activeSos: false,
  distances: null,
  positionAt: null,
  battery: null,
  ...patch,
});
const where = (plan: ReturnType<typeof smartAssignment>) =>
  Object.fromEntries(plan.lines.map((line) => [line.searcherId, line.areaId]));
const steep = { slope: { meanDeg: 22, maxDeg: 35 }, landCover: null };

describe('bestMatching', () => {
  it('takes the best total rather than the best first choice', () => {
    expect(
      bestMatching([
        [10, 9],
        [9, 1],
      ]),
    ).toEqual([1, 0]);
  });

  it('leaves out a row with no allowed column', () => {
    expect(bestMatching([[null], [5]])).toEqual([-1, 0]);
    expect(bestMatching([])).toEqual([]);
  });
});

describe('smartAssignment', () => {
  it('sizes a team by the scan time, between a pair and four', () => {
    expect([null, 60, 500, 5000].map((scanMinutes) => teamSizeOf({ scanMinutes }))).toEqual([2, 2, 3, 4]);
  });

  it('mans the more probable area first and pairs people before spreading thin', () => {
    const areas = [area('low', { probability: 0.05 }), area('high', { probability: 0.4 })];
    const plan = smartAssignment({ searchers: [searcher(1), searcher(2)], areas, now });
    expect(where(plan)).toEqual({ s1: 'high', s2: 'high' });
    expect(plan.short).toEqual([{ areaId: 'low', missing: 2 }]);
  });

  it('sends each to the area near them', () => {
    const near = (id: string) =>
      new Map([
        ['a', id === 'a' ? 100 : 3000],
        ['b', id === 'b' ? 100 : 3000],
      ]);
    const one = { others: { count: 1, firstAiders: 0 } };
    const plan = smartAssignment({
      searchers: [searcher(1, { distances: near('b') }), searcher(2, { distances: near('a') })],
      areas: [area('a', one), area('b', one)],
      now,
    });
    expect(where(plan)).toEqual({ s1: 'b', s2: 'a' });
    expect(plan.lines[0]).toMatchObject({ distanceMeters: 100, kind: 'assign' });
  });

  it('gives the steep area to the fit ones, and says why', () => {
    const profile = (fitness: 'low' | 'high') => ({ fitness, experience: 'some' as const, skills: [] });
    const one = { others: { count: 1, firstAiders: 0 } };
    const plan = smartAssignment({
      searchers: [searcher(1, { profile: profile('low') }), searcher(2, { profile: profile('high') })],
      areas: [area('steep', { ...one, traits: steep }), area('flat', one)],
      now,
    });
    expect(where(plan)).toEqual({ s1: 'flat', s2: 'steep' });
    expect(plan.lines[1]?.fit?.reasons).toContain('שטח תלול, כושר גבוה');
  });

  it('never sends an inexperienced searcher alone to steep ground', () => {
    const areas = [area('steep', { traits: steep })];
    const plan = smartAssignment({ searchers: [searcher(1)], areas, now });
    expect(plan.lines).toEqual([]);
    expect(plan.unassigned).toEqual([{ searcherId: 's1', reason: 'steep_alone' }]);
    expect(smartAssignment({ searchers: [searcher(1), searcher(2)], areas, now }).lines).toHaveLength(2);
  });

  it('leaves out who has an SOS, left, is paused, or is offline in an area', () => {
    const plan = smartAssignment({
      searchers: [
        searcher(1, { activeSos: true }),
        searcher(2, { ended: true }),
        searcher(3, { taskStatus: 'paused', areaId: 'a' }),
        searcher(4, { offline: true, areaId: 'a' }),
        searcher(5, { offline: true }),
      ],
      areas: [area('a')],
      now,
    });
    expect(plan.excluded.map((row) => row.reason)).toEqual(['sos', 'ended', 'paused', 'offline']);
    expect(where(plan)).toEqual({ s5: 'a' });
  });

  it('keeps a searcher where they are unless a move is worth it, and marks a move', () => {
    const areas = [area('here', { probability: 0.25 }), area('there', { probability: 0.3 })];
    const one = searcher(1, { areaId: 'here', taskStatus: 'searching' });
    expect(smartAssignment({ searchers: [one], areas, now }).lines[0]).toMatchObject({
      areaId: 'here',
      kind: 'stay',
      warnings: ['no_location', 'searching'],
    });
    const idle = [area('here', { probability: 0.01 }), area('there', { probability: 0.6 })];
    expect(smartAssignment({ searchers: [one], areas: idle, now }).lines[0]).toMatchObject({ kind: 'move' });
  });

  it('says when there are more people than places, and when there is no area', () => {
    const many = [1, 2, 3].map((n) => searcher(n));
    const plan = smartAssignment({ searchers: many, areas: [area('a')], now });
    expect(plan.lines).toHaveLength(2);
    expect(plan.unassigned).toEqual([{ searcherId: 's3', reason: 'all_manned' }]);
    expect(smartAssignment({ searchers: many, areas: [], now }).unassigned[0]?.reason).toBe('no_areas');
  });

  it('flags an old location and a low battery', () => {
    const one = searcher(1, { distances: new Map(), positionAt: new Date('2026-12-30T11:00:00Z'), battery: 10 });
    const plan = smartAssignment({ searchers: [one], areas: [area('a')], now });
    expect(plan.lines[0]?.warnings).toEqual(['stale_location', 'low_battery']);
  });
});
