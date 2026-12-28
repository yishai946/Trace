import type { ProbabilityBasisResponse, ProbabilityMap, ProbabilityResponse } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { probabilityInfoOf } from './info';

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

  it('says in words that the first map is being calculated', () => {
    const none = probabilityInfoOf({ status: 'pending', missing: [], terrain: 'pending', map: null }, undefined, true);
    expect(none.notices[0]?.text).toContain('מחשב');
    expect(none.updating).toBe(false);
  });

  it('marks an earlier map as updating, with no words, and not while offline', () => {
    const earlier = probabilityInfoOf({ ...ready, status: 'pending' }, undefined, true);
    expect(earlier).toMatchObject({ hasMap: true, updating: true, notices: [] });
    expect(probabilityInfoOf({ ...ready, status: 'pending' }, undefined, false).updating).toBe(false);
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

  it('leaves out the basis of another version than the map shown', () => {
    const basis = { version: 3, basis: { terrain: { cases: 120 } } } as ProbabilityBasisResponse;
    expect(probabilityInfoOf(ready, basis, true)).toMatchObject({ basis: null });
  });
});

describe('the transition zone', () => {
  it('adds no notice line: the dialog and the details say it', () => {
    const zone = { basis: { terrain: { cases: 1 }, transition: { scale: 0.8 } } } as ProbabilityBasisResponse;
    expect(probabilityInfoOf(ready, { ...zone, version: 2 }, true).notices).toEqual([]);
  });
});
