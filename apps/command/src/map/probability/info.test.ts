import type { ProbabilityBasisResponse, ProbabilityMap, ProbabilityResponse } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { probabilityInfoOf, tierOf } from './info';

const map: ProbabilityMap = {
  version: 2,
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  origin: [34.78, 32.08],
  cellSizeMeters: 30,
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.03,
  terrain: 'ready',
  cells: [],
  containment: [
    { level: 0.25, cells: 1, minProbability: 0.01 },
    { level: 0.5, cells: 4, minProbability: 0.005 },
    { level: 0.75, cells: 9, minProbability: 0.002 },
    { level: 0.95, cells: 20, minProbability: 0.0005 },
  ],
};
const ready: ProbabilityResponse = { status: 'ready', missing: [], terrain: 'ready', map };

describe('probabilityInfoOf', () => {
  it('says nothing and has no map before the first answer', () => {
    expect(probabilityInfoOf(undefined, undefined, true)).toMatchObject({ hasMap: false, notices: [] });
  });

  it('has the map numbers and no notice when all is well', () => {
    const info = probabilityInfoOf(ready, undefined, true);
    expect(info).toMatchObject({ hasMap: true, notices: [], rowProbability: 0.03, radius95Meters: 1000 });
    expect(info.tierMinimums).toEqual({ veryHigh: 0.005, high: 0.002, medium: 0.0005 });
  });

  it('names what is missing and points to setting it', () => {
    const info = probabilityInfoOf(
      { status: 'missing_input', missing: ['lkp'], terrain: 'none', map: null },
      undefined,
      true,
    );
    expect(info.hasMap).toBe(false);
    expect(info.notices[0]?.text).toContain('נקודה אחרונה ידועה');
  });

  it('says it is calculating, with or without an earlier map', () => {
    const none = probabilityInfoOf({ status: 'pending', missing: [], terrain: 'pending', map: null }, undefined, true);
    expect(none.notices[0]?.text).toContain('מחשב');
    const earlier = probabilityInfoOf({ ...ready, status: 'pending' }, undefined, true);
    expect(earlier.hasMap).toBe(true);
    expect(earlier.notices[0]?.text).toContain('הגרסה הקודמת');
  });

  it('warns that the map is not up to date, that terrain is missing, and that Command is offline', () => {
    const stale = probabilityInfoOf(
      { ...ready, status: 'not_updated', map: { ...map, terrain: 'missing' } },
      undefined,
      false,
    );
    expect(stale.notices.map((n) => n.kind)).toEqual(['warning', 'warning', 'warning']);
    expect(stale.notices.map((n) => n.text).join(' ')).toContain('לא Live');
  });

  it('carries the number of cases the terrain weights are based on', () => {
    const basis = { version: 2, basis: { terrain: { cases: 120 } } } as ProbabilityBasisResponse;
    expect(probabilityInfoOf(ready, basis, true).terrainCases).toBe(120);
  });

  it('leaves out the basis of another version than the map shown', () => {
    const basis = { version: 3, basis: { terrain: { cases: 120 } } } as ProbabilityBasisResponse;
    expect(probabilityInfoOf(ready, basis, true)).toMatchObject({ terrainCases: null, basis: null });
  });
});

describe('the transition zone notice', () => {
  it('adds a line to the legend only when the basis of the map shown has a transition', () => {
    const zone = { basis: { terrain: { cases: 1 }, transition: { scale: 0.8 } } } as ProbabilityBasisResponse;
    expect(probabilityInfoOf(ready, { ...zone, version: 2 }, true).notices.map((n) => n.text)).toEqual([
      'הנקודה באזור מעבר בין אקלים ממוזג ליבש: המפה משלבת את שתי הטבלאות.',
    ]);
    expect(probabilityInfoOf(ready, { ...zone, version: 3 }, true).notices).toEqual([]);
  });
});

describe('tierOf', () => {
  const minimums = { veryHigh: 0.005, high: 0.002, medium: 0.0005 };

  it('puts a cell in the tier of the smallest Containment that reaches it', () => {
    expect(tierOf(0.01, minimums)).toBe('veryHigh');
    expect(tierOf(0.003, minimums)).toBe('high');
    expect(tierOf(0.001, minimums)).toBe('medium');
    expect(tierOf(0.0001, minimums)).toBe('low');
  });
});
