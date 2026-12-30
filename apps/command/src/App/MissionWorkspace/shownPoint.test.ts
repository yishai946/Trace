import { describe, expect, it } from 'vitest';
import { lkps, sightingA, sightingB } from '../../mission/fixtures';
import { shownPoint } from './shownPoint';

const lkp = lkps[0]!;

describe('shownPoint', () => {
  it("is a sighting's own position, rejected ones too", () => {
    expect(shownPoint(sightingB.id, [sightingA, sightingB], lkp)).toEqual(sightingB.position.coordinates);
  });

  it('is the current LKP for `lkp`', () => {
    expect(shownPoint('lkp', [sightingA], lkp)).toEqual(lkp.position.coordinates);
  });

  it('is an earlier LKP by its own id', () => {
    expect(shownPoint(lkps[1]!.id, [], lkp, lkps)).toEqual(lkps[1]!.position.coordinates);
  });

  it('is nothing without a choice, a current LKP or a sighting that loaded', () => {
    expect(shownPoint(null, [sightingA], lkp)).toBeNull();
    expect(shownPoint('lkp', [sightingA], null)).toBeNull();
    expect(shownPoint(sightingB.id, undefined, lkp)).toBeNull();
  });
});
