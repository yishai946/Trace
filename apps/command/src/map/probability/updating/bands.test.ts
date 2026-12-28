import { describe, expect, it } from 'vitest';
import { BANDS, bandFeatures } from './bands';

describe('bandFeatures', () => {
  it('groups the cells into rings from the last known point out', () => {
    const cell = (lng: number) => ({
      q: 0,
      r: 0,
      p: 0.1,
      weight: 1,
      patch: 0,
      heat: 1,
      estimate: false,
      ring: [
        [lng, 32],
        [lng + 0.001, 32],
        [lng, 32.001],
      ] as [number, number][],
    });
    const { features } = bandFeatures([cell(34), cell(34.1)], [34, 32]);
    expect(features).toHaveLength(BANDS);
    expect(features[0]?.geometry.coordinates).toHaveLength(1);
    expect(features[BANDS - 1]?.geometry.coordinates).toHaveLength(1);
  });
});
