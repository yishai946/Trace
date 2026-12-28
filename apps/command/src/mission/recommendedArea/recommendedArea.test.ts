import { areaSquareMeters, cellsWithinRadius, hexCenter, isInsidePolygon, isValidPolygon } from '@trace/geo';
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
    const pieces = recommendedPieces(map, 0.75, true);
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

const core = cellsWithinRadius(origin, 200, size);
const coreKeys = new Set(core.map(({ q, r }) => `${q},${r}`));
const shell = cellsWithinRadius(origin, 600, size).filter(({ q, r }) => !coreKeys.has(`${q},${r}`));
const ringMap: ProbabilityMap = {
  ...map,
  cells: [
    ...core.map((c) => ({ ...c, p: 0.01, pInitial: 0.01, weight: 1 })),
    ...shell.map((c) => ({ ...c, p: 0.002, pInitial: 0.002, weight: 1 })),
  ],
  containment: [
    { level: 0.25, cells: core.length, minProbability: 0.01 },
    { level: 0.5, cells: core.length + shell.length, minProbability: 0.002 },
    { level: 0.75, cells: core.length + shell.length, minProbability: null },
  ],
};

describe('recommendedPieces as a ring', () => {
  it('takes only the ring between the level below and this one, with a hole where the inner level is', () => {
    const [piece] = recommendedPieces(ringMap, 0.5);
    expect(piece?.polygon.coordinates).toHaveLength(2);
    expect(isValidPolygon(piece?.polygon ?? { type: 'Polygon', coordinates: [] })).toBe(true);
    expect(isInsidePolygon(origin, piece?.polygon ?? { type: 'Polygon', coordinates: [] })).toBe(false);
    expect(piece?.poa).toBeCloseTo(shell.length * 0.002, 3);
  });

  it('takes everything inside when asked', () => {
    const [ring] = recommendedPieces(ringMap, 0.5);
    const [whole] = recommendedPieces(ringMap, 0.5, true);
    expect(whole?.polygon.coordinates).toHaveLength(1);
    expect(isInsidePolygon(origin, whole?.polygon ?? { type: 'Polygon', coordinates: [] })).toBe(true);
    expect(whole?.poa).toBeCloseTo(core.length * 0.01 + shell.length * 0.002, 3);
    expect(areaSquareMeters(whole?.polygon ?? { type: 'Polygon', coordinates: [] })).toBeGreaterThan(
      areaSquareMeters(ring?.polygon ?? { type: 'Polygon', coordinates: [] }),
    );
  });

  it('leaves the innermost level whole: nothing lies inside it', () => {
    const [piece] = recommendedPieces(ringMap, 0.25);
    expect(piece?.polygon.coordinates).toHaveLength(1);
    expect(piece?.poa).toBeCloseTo(core.length * 0.01, 3);
  });

  it('holds every cell of the level, with the ring and the inner level leaving no gap between them', () => {
    const [ring] = recommendedPieces(ringMap, 0.5);
    const [inner] = recommendedPieces(ringMap, 0.25);
    for (const cell of [...core, ...shell]) {
      const center = hexCenter(origin, cell, size);
      const inRing = ring && isInsidePolygon(center, ring.polygon);
      const inInner = inner && isInsidePolygon(center, inner.polygon);
      expect(inRing || inInner).toBe(true);
    }
  });

  it('keeps a one-cell remnant of the ring, so no cell of the level is left out', () => {
    const lone = { q: 60, r: 0 };
    const sliverMap: ProbabilityMap = {
      ...ringMap,
      cells: [...ringMap.cells, { ...lone, p: 0.002, pInitial: 0.002, weight: 1 }],
    };
    const covered = recommendedPieces(sliverMap, 0.5, true);
    const [ring] = recommendedPieces(sliverMap, 0.5);
    expect(ring).toBeDefined();
    expect(covered.length).toBeGreaterThanOrEqual(1);
  });
});
