import { distanceModel, selectDistanceTable } from '@trace/domain';
import { bearingDegrees, distanceMeters, hexCenter, type LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { basisOf } from './probability.basis';
import { computeProbability } from './probability.compute';
import { headingFrom, type Heading } from './probability.direction';
import type { ProbabilityInputs } from './probability.inputs';

const MODIIN: LngLat = [35.0, 31.9];
const BEERSHEBA: LngLat = [34.79, 31.25];
const EAST: Heading = { source: 'travel_direction', bearingDegrees: 90 };
const WEST: Heading = { source: 'travel_direction', bearingDegrees: 270 };

type Map = NonNullable<Awaited<ReturnType<typeof computeProbability>>>;

async function mapOf(heading: Heading | null, categoryId = 'hiker', origin = MODIIN): Promise<Map> {
  const map = await computeProbability({ origin, categoryId, terrainType: 'temperate-mountain', heading });
  if (!map) throw new Error('no map');
  return map;
}

/** The probability of the cells whose direction from the origin lies within `within` degrees of `bearing`. */
function towards(map: Map, origin: LngLat, bearing: number, within: number): number {
  return map.cells.reduce((total, { cell, p }) => {
    const center = hexCenter(origin, cell, map.cellSizeMeters);
    if (distanceMeters(origin, center) < map.cellSizeMeters * 2) return total;
    const apart = Math.abs(((bearingDegrees(origin, center) - bearing + 540) % 360) - 180);
    return apart <= within ? total + p : total;
  }, 0);
}

const sum = (map: Map) => map.cells.reduce((total, cell) => total + cell.p, 0) + map.rowProbability;

describe('the direction of travel shapes the map (#944)', () => {
  it('moves probability toward the direction and away from behind it, with the total still 1', async () => {
    const east = await mapOf(EAST);
    const none = await mapOf(null);
    expect(sum(east)).toBeCloseTo(1, 9);
    expect(towards(east, MODIIN, 90, 45)).toBeGreaterThan(towards(none, MODIIN, 90, 45) * 1.15);
    expect(towards(east, MODIIN, 270, 45)).toBeLessThan(towards(none, MODIIN, 270, 45) * 0.85);
  });

  it('wraps around north: a heading of 350 favors cells just east of north as much as west of it', async () => {
    const heading: Heading = { source: 'travel_direction', bearingDegrees: 350 };
    const map = await mapOf(heading);
    expect(towards(map, MODIIN, 10, 20)).toBeGreaterThan(towards(map, MODIIN, 170, 20) * 1.5);
    expect(towards(map, MODIIN, 340, 20)).toBeGreaterThan(towards(map, MODIIN, 190, 20) * 1.5);
  });

  it('turns with the direction: west favors the west', async () => {
    const west = await mapOf(WEST);
    expect(towards(west, MODIIN, 270, 45)).toBeGreaterThan(towards(west, MODIIN, 90, 45) * 1.5);
  });

  it('keeps the distance layer: the rest of the world and the mass inside each radius stay the book own', async () => {
    const east = await mapOf(EAST);
    const picked = selectDistanceTable('hiker', 'temperate-mountain');
    if (!picked) throw new Error('no table');
    const model = distanceModel('hiker', picked.selector);
    expect(east.rowProbability).toBeCloseTo(model.rowProbability, 9);
    const meters = (picked.table.p75 ?? 0) * 1000;
    const inside = east.cells
      .filter(({ cell }) => distanceMeters(MODIIN, hexCenter(MODIIN, cell, east.cellSizeMeters)) <= meters)
      .reduce((total, { p }) => total + p, 0);
    expect(Math.abs(inside - model.cdf(meters))).toBeLessThan(0.08);
  });

  it('keeps the containment lines consistent with the cells', async () => {
    const east = await mapOf(EAST);
    const none = await mapOf(null);
    const [c25, , , c95] = east.containment;
    expect(c25?.minProbability).not.toBeNull();
    expect(c95?.cells).toBeGreaterThan(c25?.cells ?? 0);
    // A direction concentrates the likely cells: fewer cells hold the first quarter than without one.
    expect(c25?.cells).toBeLessThan(none.containment[0]?.cells ?? 0);
  });

  it('leaves the map as it was with no direction', async () => {
    const none = await mapOf(null);
    const absent = await computeProbability({
      origin: MODIIN,
      categoryId: 'hiker',
      terrainType: 'temperate-mountain',
    });
    expect(absent?.cells.map((cell) => cell.p)).toEqual(none.cells.map((cell) => cell.p));
    expect(none.direction).toBeNull();
  });

  it('shapes the map of a category with no table of its own by the general table (autistic)', async () => {
    const east = await mapOf(EAST, 'autistic');
    const none = await mapOf(null, 'autistic');
    expect(sum(east)).toBeCloseTo(1, 9);
    expect(towards(east, MODIIN, 90, 45)).toBeGreaterThan(towards(none, MODIIN, 90, 45));
    expect(east.direction?.own).toMatchObject({ selection: 'general', table: { n: 519 } });
  });

  it('uses each map own climate table in the transition zone and still totals 1', async () => {
    const east = await mapOf(EAST, 'hiker', BEERSHEBA);
    expect(sum(east)).toBeCloseTo(1, 9);
    expect(east.direction?.own?.table.climate).toBe('temperate');
    expect(east.direction?.alternate?.table.climate).toBe('dry');
  });
});

describe('what the basis says about the direction', () => {
  const inputsOf = (heading: Heading | null, categoryId: string): ProbabilityInputs => ({
    ended: false,
    clues: [],
    lkp: { id: 'x', position: MODIIN, observedAt: new Date('2026-12-27T08:00:00Z') },
    categoryId,
    terrainType: 'temperate-mountain',
    heading,
    reach: null,
    now: new Date('2026-12-27T09:00:00Z'),
    terrainStatus: 'none',
  });

  it('names the table, its cases and its page, and says how the climate was matched', async () => {
    const basis = basisOf(inputsOf(EAST, 'hiker'), await mapOf(EAST));
    expect(basis.direction).toMatchObject({
      source: 'travel_direction',
      bearingDegrees: 90,
      selection: 'exact',
      table: { climate: 'temperate', cases: 134, anglesDegrees: [2, 23, 64, 132] },
      alternate: null,
    });
    expect(basis.direction?.table?.source.printedPage).toBeGreaterThan(0);
  });

  it('marks the general table as general for a category with none of its own', async () => {
    const basis = basisOf(inputsOf(EAST, 'autistic'), await mapOf(EAST, 'autistic'));
    expect(basis.direction).toMatchObject({
      selection: 'general',
      table: { cases: 519, anglesDegrees: [2, 30, 76, 140] },
    });
  });

  it('is null without a direction, and shows both tables in the transition zone', async () => {
    expect(basisOf(inputsOf(null, 'hiker'), await mapOf(null)).direction).toBeNull();
    const zone = basisOf(
      { ...inputsOf(EAST, 'hiker'), lkp: { id: 'x', position: BEERSHEBA, observedAt: new Date() } },
      await mapOf(EAST, 'hiker', BEERSHEBA),
    );
    expect(zone.direction?.alternate).toMatchObject({ climate: 'dry', cases: 28 });
  });
});

describe('headingFrom (#945)', () => {
  const origin: LngLat = [35.0, 31.9];

  it('takes the compass point the commander gave, even with a destination', () => {
    expect(headingFrom({ travelDirection: 'w', destination: [35.1, 31.9], origin })).toEqual({
      source: 'travel_direction',
      bearingDegrees: 270,
    });
  });

  it('takes the line to a destination with a location when no direction was given', () => {
    const heading = headingFrom({ travelDirection: null, destination: [35.1, 31.9], origin });
    expect(heading?.source).toBe('destination');
    expect(heading?.bearingDegrees).toBeCloseTo(90, 0);
  });

  it('gives none for a destination with no location, or one closer than 200 m, or no last known point', () => {
    expect(headingFrom({ travelDirection: null, destination: null, origin })).toBeNull();
    expect(headingFrom({ travelDirection: null, destination: [35.0005, 31.9], origin })).toBeNull();
    expect(headingFrom({ travelDirection: null, destination: [35.1, 31.9], origin: null })).toBeNull();
    expect(headingFrom({ travelDirection: 'x', destination: null, origin })).toBeNull();
  });
});
