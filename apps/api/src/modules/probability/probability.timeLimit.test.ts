import { distanceMeters, hexCenter, type LngLat } from '@trace/geo';
import { reachSince } from '@trace/domain';
import { describe, expect, it } from 'vitest';
import { basisOf } from './probability.basis';
import { computeProbability } from './probability.compute';
import { inputsKeyOf, type ProbabilityInputs } from './probability.inputs';

const ORIGIN: LngLat = [35.0, 31.9];
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const AT = new Date('2026-12-27T08:00:00Z');

const reachAfter = (ms: number, categoryId = 'hiker', mobility: string | null = null) =>
  reachSince({ categoryId, mobility, elapsedMs: ms });

async function mapOf(ms: number | null, clues: Parameters<typeof computeProbability>[0]['clues'] = []) {
  const reach = ms === null ? null : reachAfter(ms);
  const map = await computeProbability({
    origin: ORIGIN,
    categoryId: 'hiker',
    terrainType: 'temperate-mountain',
    reach,
    clues,
  });
  if (!map) throw new Error('no map');
  return map;
}

const total = (map: Awaited<ReturnType<typeof mapOf>>) =>
  map.cells.reduce((sum, c) => sum + c.p, 0) + map.rowProbability;

/** The probability of the cells whose nearest edge is farther than `meters` from the origin. */
function beyond(map: Awaited<ReturnType<typeof mapOf>>, meters: number): number {
  return map.cells.reduce((sum, { cell, p }) => {
    const center = hexCenter(ORIGIN, cell, map.cellSizeMeters);
    return distanceMeters(ORIGIN, center) - map.cellSizeMeters > meters ? sum + p : sum;
  }, 0);
}

describe('the time since the last known point limits the map (decision 132)', () => {
  it('gives no probability to places farther than the person could have walked, and the total stays 1', async () => {
    const map = await mapOf(30 * MINUTE); // a hiker: 3 km
    expect(total(map)).toBeCloseTo(1, 9);
    expect(beyond(map, 3000)).toBe(0);
    expect(map.rowProbability).toBeCloseTo(0, 9);
    expect(map.timeLimit).toMatchObject({ reachMeters: 3000, speedKmh: 6, active: true });
  });

  it('is the same map as without a limit once the reach passes the range', async () => {
    const free = await mapOf(null);
    const late = await mapOf(500 * HOUR);
    expect(late.timeLimit?.active).toBe(false);
    expect(late.cells.map((c) => c.p)).toEqual(free.cells.map((c) => c.p));
  });

  it('opens up as time passes, without the rings growing', async () => {
    const early = await mapOf(30 * MINUTE);
    const later = await mapOf(2 * HOUR);
    expect(beyond(later, 3000)).toBeGreaterThan(0);
    expect(later.cellSizeMeters).toBe(early.cellSizeMeters);
  });

  it('puts no limit on an unknown or wrong time', async () => {
    const free = await mapOf(null);
    const wrong = await computeProbability({
      origin: ORIGIN,
      categoryId: 'hiker',
      terrainType: 'temperate-mountain',
      reach: reachAfter(-HOUR),
    });
    expect(wrong?.cells.map((c) => c.p)).toEqual(free.cells.map((c) => c.p));
  });

  it('keeps a clue beyond the limit: clues are added after it', async () => {
    const far: LngLat = [35.0, 31.95]; // about 5.5 km north
    const map = await mapOf(30 * MINUTE, [{ id: 'c', source: 'witness', position: far }]);
    expect(total(map)).toBeCloseTo(1, 9);
    expect(beyond(map, 3000)).toBeGreaterThan(0);
    expect(map.clues[0]?.applied).toBe(true);
  });
});

describe('the basis and the key of a time-limited map', () => {
  const inputsOf = (ms: number): ProbabilityInputs => ({
    ended: false,
    clues: [],
    lkp: { id: 'l', position: ORIGIN, observedAt: AT },
    categoryId: 'hiker',
    terrainType: 'temperate-mountain',
    heading: null,
    reach: reachAfter(ms),
    now: new Date(AT.getTime() + ms),
    terrainStatus: 'none',
  });

  it('records the limit as our estimate, with the time that passed', async () => {
    const basis = basisOf(inputsOf(30 * MINUTE), await mapOf(30 * MINUTE));
    expect(basis.timeLimit).toEqual({
      reachMeters: 3000,
      speedKmh: 6,
      elapsedMinutes: 30,
      active: true,
      origin: 'estimate',
    });
  });

  it('changes the key when the limit moves a step, not every minute', () => {
    expect(inputsKeyOf(inputsOf(60 * MINUTE))).toBe(inputsKeyOf(inputsOf(61 * MINUTE)));
    expect(inputsKeyOf(inputsOf(60 * MINUTE))).not.toBe(inputsKeyOf(inputsOf(90 * MINUTE)));
  });
});
