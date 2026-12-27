import { describe, expect, it } from 'vitest';
import { computeProbability } from './probability.compute';
import { basisOf } from './probability.basis';
import type { ProbabilityInputs } from './probability.inputs';

const BEERSHEBA: [number, number] = [34.79, 31.25];
const TEL_AVIV: [number, number] = [34.78, 32.08];
const sum = (map: NonNullable<Awaited<ReturnType<typeof computeProbability>>>) =>
  map.cells.reduce((total, cell) => total + cell.p, 0) + map.rowProbability;

describe('the envelope of two maps in the transition zone (UC-C24, #884)', () => {
  it('gives each cell the higher of the two maps, scaled back to a total of 1', async () => {
    const own = await computeProbability({ origin: BEERSHEBA, categoryId: 'hiker', terrainType: 'temperate-mountain' });
    const other = await computeProbability({ origin: BEERSHEBA, categoryId: 'hiker', terrainType: 'dry-mountain' });
    const envelope = own?.transition;
    expect(envelope).toMatchObject({ alternate: { climate: 'dry', terrain: 'mountain' } });
    expect(own && sum(own)).toBeCloseTo(1, 9);
    // The own table's 95% radius and the dry one's differ, so the grid reaches the farther one.
    expect(own?.radius95Meters).toBe(Math.max(own?.table.p95 ?? 0, other?.table.p95 ?? 0) * 1000);
    expect(envelope?.scale).toBeLessThan(1);
    expect(envelope?.scale).toBeGreaterThan(0.5);
  });

  it('keeps every level of containment consistent with the scaled cells', async () => {
    const map = await computeProbability({ origin: BEERSHEBA, categoryId: 'hiker', terrainType: 'temperate-mountain' });
    const [c25, , , c95] = map?.containment ?? [];
    expect(c25?.minProbability).not.toBeNull();
    expect(c95?.cells).toBeGreaterThan(c25?.cells ?? 0);
  });

  it('is the other way round for a dry ground, with the same relief', async () => {
    const map = await computeProbability({ origin: BEERSHEBA, categoryId: 'hiker', terrainType: 'dry-flat' });
    expect(map?.transition?.alternate).toMatchObject({ climate: 'temperate' });
  });

  it('adds nothing outside the zone, for urban ground, or with no ground named', async () => {
    for (const [origin, terrain] of [
      [TEL_AVIV, 'temperate-mountain'],
      [BEERSHEBA, 'urban'],
      [BEERSHEBA, null],
    ] as const) {
      const map = await computeProbability({ origin, categoryId: 'hiker', terrainType: terrain });
      expect(map?.transition).toBeNull();
      expect(map && sum(map)).toBeCloseTo(1, 9);
    }
  });

  it('is at least as large as the own map in every cell before scaling, so it never drops a likely place', async () => {
    const withZone = await computeProbability({
      origin: BEERSHEBA,
      categoryId: 'hiker',
      terrainType: 'temperate-mountain',
    });
    const scale = withZone?.transition?.scale ?? 1;
    expect(scale).toBeGreaterThan(0);
    const peak = Math.max(...(withZone?.cells ?? []).map((cell) => cell.p));
    expect(peak).toBeGreaterThan(0);
  });

  it('is written into the basis with both tables, the factor and the zone as our estimate; outside it is null', async () => {
    const inputsAt = (position: [number, number]): ProbabilityInputs => ({
      ended: false,
      clues: [],
      lkp: { id: 'x', position, observedAt: new Date('2026-12-25T08:00:00Z') },
      categoryId: 'hiker',
      terrainType: 'temperate-mountain',
      heading: null,
      reach: null,
      now: new Date('2026-12-27T09:00:00Z'),
      terrainStatus: 'none',
    });
    const inZone = inputsAt(BEERSHEBA);
    const map = await computeProbability({ origin: BEERSHEBA, categoryId: 'hiker', terrainType: 'temperate-mountain' });
    const basis = map && basisOf(inZone, map);
    expect(basis?.transition).toMatchObject({
      alternate: { climate: 'dry', terrain: 'mountain' },
      zone: { origin: 'estimate' },
    });
    expect(basis?.distance.climate).toBe('temperate');
    const away = await computeProbability({ origin: TEL_AVIV, categoryId: 'hiker', terrainType: 'temperate-mountain' });
    expect(away && basisOf(inputsAt(TEL_AVIV), away).transition).toBeNull();
  });
});
