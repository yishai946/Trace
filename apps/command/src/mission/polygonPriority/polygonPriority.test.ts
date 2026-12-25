import { hexCenter } from '@trace/geo';
import type { MissionPolygon, ProbabilityMap } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { polygonPriorities, sortByPriority } from './index';

const origin: [number, number] = [34.78, 32.08];
const size = 100;
const map: ProbabilityMap = {
  version: 1,
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  origin,
  cellSizeMeters: size,
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.1,
  terrain: 'ready',
  cells: [
    { q: 0, r: 0, p: 0.3, pInitial: 0.4, weight: 1 },
    { q: 1, r: 0, p: 0.2, pInitial: 0.2, weight: 1 },
    { q: 9, r: 0, p: 0.4, pInitial: 0.3, weight: 1 },
  ],
  containment: [],
};

const around = (cell: { q: number; r: number }, half: number): MissionPolygon['geometry'] => {
  const [lng, lat] = hexCenter(origin, cell, size);
  const d = half / 111_320;
  return {
    type: 'Polygon',
    coordinates: [
      [
        [lng - d, lat - d],
        [lng + d, lat - d],
        [lng + d, lat + d],
        [lng - d, lat + d],
        [lng - d, lat - d],
      ],
    ],
  };
};
const polygon = (id: string, geometry: MissionPolygon['geometry']) => ({ id, geometry }) as MissionPolygon;

describe('polygonPriorities', () => {
  it('sums the probability of the cells whose center is inside, initial and current', () => {
    const result = polygonPriorities([polygon('a', around({ q: 0, r: 0 }, 50))], map);
    expect(result.get('a')?.current).toBeCloseTo(0.3);
    expect(result.get('a')?.initial).toBeCloseTo(0.4);
  });

  it('is zero for an area with no cell center, and has a density per square kilometer', () => {
    const empty = polygonPriorities([polygon('a', around({ q: 4, r: 0 }, 50))], map).get('a');
    expect(empty).toEqual({ initial: 0, current: 0, density: 0 });
    const dense = polygonPriorities([polygon('b', around({ q: 0, r: 0 }, 50))], map).get('b');
    expect(dense?.density).toBeGreaterThan(25);
    expect(dense?.density).toBeLessThan(40);
  });

  it('counts a cell for each of the overlapping areas that hold it, so the sum can pass 100%', () => {
    const both = polygonPriorities(
      [polygon('a', around({ q: 0, r: 0 }, 50)), polygon('b', around({ q: 0, r: 0 }, 400))],
      map,
    );
    expect((both.get('a')?.current ?? 0) + (both.get('b')?.current ?? 0)).toBeGreaterThan(0.5);
  });

  it('is empty without a map', () => {
    expect(polygonPriorities([polygon('a', around({ q: 0, r: 0 }, 50))], null).size).toBe(0);
  });
});

describe('sortByPriority', () => {
  const rows = [
    { polygon: polygon('a', around({ q: 0, r: 0 }, 50)) },
    { polygon: polygon('b', around({ q: 9, r: 0 }, 400)) },
  ];
  const priorities = new Map([
    ['a', { initial: 0.4, current: 0.3, density: 30 }],
    ['b', { initial: 0.3, current: 0.4, density: 1 }],
  ]);

  it('orders by POA or by density, highest first, and keeps the page order for status', () => {
    expect(sortByPriority(rows, 'poa', priorities).map((r) => r.polygon.id)).toEqual(['b', 'a']);
    expect(sortByPriority(rows, 'density', priorities).map((r) => r.polygon.id)).toEqual(['a', 'b']);
    expect(sortByPriority(rows, 'status', priorities).map((r) => r.polygon.id)).toEqual(['a', 'b']);
  });

  it('puts an area without a priority last', () => {
    expect(
      sortByPriority(rows, 'poa', new Map([['a', { initial: 0, current: 0.1, density: 1 }]])).map((r) => r.polygon.id),
    ).toEqual(['a', 'b']);
  });
});
