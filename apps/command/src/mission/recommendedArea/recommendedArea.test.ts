import { hexCenter, cellsWithinRadius, isValidPolygon } from '@trace/geo';
import type { ProbabilityMap } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { recommendedLevels, recommendedPieces } from './index';

const origin: [number, number] = [34.78, 32.08];
const size = 40;
const near = cellsWithinRadius(origin, 400, size);
const far = cellsWithinRadius(origin, 100, size).map(({ q, r }) => ({ q: q + 40, r }));
const cells = [
  ...near.map((c) => ({ ...c, p: 0.003, pInitial: 0.003, weight: 1 })),
  ...far.map((c) => ({ ...c, p: 0.002, pInitial: 0.002, weight: 1 })),
];
const map: ProbabilityMap = {
  version: 1,
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  origin,
  cellSizeMeters: size,
  radius95Meters: 500,
  rangeRadiusMeters: 600,
  rowProbability: 0.1,
  terrain: 'ready',
  cells,
  containment: [
    { level: 0.5, cells: near.length, minProbability: 0.003 },
    { level: 0.75, cells: cells.length, minProbability: 0.002 },
    { level: 0.95, cells: cells.length, minProbability: null },
  ],
};

describe('recommendedLevels', () => {
  it('lists the levels the map reaches', () => {
    expect(recommendedLevels(map)).toEqual([0.5, 0.75]);
    expect(recommendedLevels(null)).toEqual([]);
  });
});

describe('recommendedPieces', () => {
  it('gives one valid search area for a Containment in one piece, with its probability', () => {
    const pieces = recommendedPieces(map, 0.5);
    expect(pieces).toHaveLength(1);
    expect(isValidPolygon(pieces[0]?.polygon ?? { type: 'Polygon', coordinates: [] })).toBe(true);
    expect(pieces[0]?.poa).toBeCloseTo(near.length * 0.003, 3);
    expect(pieces[0]?.squareKm).toBeGreaterThan(0.1);
  });

  it('simplifies the outline to fewer points than the cells have corners', () => {
    const ring = recommendedPieces(map, 0.5)[0]?.polygon.coordinates[0] ?? [];
    expect(ring.length).toBeLessThan(near.length);
  });

  it('gives a piece each when the Containment is split, the largest first', () => {
    const pieces = recommendedPieces(map, 0.75);
    expect(pieces).toHaveLength(2);
    expect((pieces[0]?.squareKm ?? 0) > (pieces[1]?.squareKm ?? 1)).toBe(true);
  });

  it('gives nothing for a level the cells do not reach', () => {
    expect(recommendedPieces(map, 0.95)).toEqual([]);
    expect(recommendedPieces(map, 0.123)).toEqual([]);
  });

  it('keeps the center of the grid inside the first piece', () => {
    const [lng, lat] = hexCenter(origin, { q: 0, r: 0 }, size);
    const ring = recommendedPieces(map, 0.5)[0]?.polygon.coordinates[0] ?? [];
    const lngs = ring.map((p) => p[0] ?? 0);
    expect(Math.min(...lngs)).toBeLessThan(lng);
    expect(Math.max(...lngs)).toBeGreaterThan(lng);
    expect(lat).toBeGreaterThan(0);
  });
});
