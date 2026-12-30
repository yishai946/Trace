import { hexCenter } from '@trace/geo';
import type { MissionPolygon, ProbabilityMap } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { staleAreas } from './index';

const origin: [number, number] = [34.78, 32.08];
const size = 100;
const cell = (q: number, p: number) => ({ q, r: 0, p, pInitial: p, weight: 1 });
/** The probability moved from cell 0 to cell 9. */
const map = { origin, cellSizeMeters: size, cells: [cell(0, 0.05), cell(9, 0.5)] } as ProbabilityMap;

const around = (q: number): MissionPolygon['geometry'] => {
  const [lng, lat] = hexCenter(origin, { q, r: 0 }, size);
  const d = 0.0004;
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
const area = (changes: Partial<MissionPolygon> = {}) =>
  ({
    id: 'a',
    status: 'unassigned',
    activeSearchers: 0,
    coverage: null,
    createdAt: '2026-12-30T10:00:00.000Z',
    poaAtCreation: 0.4,
    geometry: around(0),
    ...changes,
  }) as MissionPolygon;

describe('staleAreas', () => {
  it('names an area the probability left, as one that can be replaced', () => {
    expect(staleAreas([area()], map).get('a')).toEqual({ atCreation: 0.4, now: 0.05, replaceable: true });
  });

  it('keeps an area that has searchers or was searched', () => {
    expect(staleAreas([area({ status: 'active', activeSearchers: 1 })], map).get('a')?.replaceable).toBe(false);
    expect(staleAreas([area({ coverage: 30 })], map).get('a')?.replaceable).toBe(false);
    expect(staleAreas([area({ coverage: 0 })], map).get('a')?.replaceable).toBe(false);
  });

  it('says nothing about a completed area, one drawn without a map, or without a map', () => {
    expect(staleAreas([area({ status: 'completed' })], map).size).toBe(0);
    expect(staleAreas([area({ poaAtCreation: null })], map).size).toBe(0);
    expect(staleAreas([area()], null).size).toBe(0);
  });

  it('names an area the map has moved away from altogether', () => {
    expect(staleAreas([area({ geometry: around(40) })], map).get('a')?.now).toBe(0);
  });

  it('still names it after the better ground was taken by an area drawn later', () => {
    const later = area({ id: 'b', geometry: around(9), poaAtCreation: 0.5, createdAt: '2026-12-30T11:00:00.000Z' });
    expect([...staleAreas([area(), later], map).keys()]).toEqual(['a']);
  });

  it('says nothing when the better ground is already inside another area', () => {
    const other = area({ id: 'b', geometry: around(9), poaAtCreation: 0.5 });
    expect(staleAreas([area(), other], map).size).toBe(0);
  });
});
