import type { LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { containmentLabelFeatures, draftAreaLabelFeatures, scanRouteLabelFeatures } from '.';

const square = (from: number, side: number): LngLat[] => [
  [from, from],
  [from + side, from],
  [from + side, from + side],
  [from, from + side],
  [from, from],
];
const summary = (collection: ReturnType<typeof draftAreaLabelFeatures>) =>
  collection.features.map((f) => [f.geometry.coordinates, f.properties?.['label']]);

describe('labels of shapes', () => {
  it('numbers each proposed area once, in its middle', () => {
    expect(summary(draftAreaLabelFeatures([{ rings: [square(0, 2)], priority: 3 }]))).toEqual([[[1, 1], '3']]);
    expect(draftAreaLabelFeatures().features).toEqual([]);
  });

  it('writes a Containment percentage once per separate outline, not on its holes', () => {
    const probability = {
      cells: [],
      patches: [],
      containment: [{ level: 0.5, rings: [square(0, 10), square(4, 2), square(20, 2)] }],
    };
    expect(summary(containmentLabelFeatures(probability))).toEqual([
      [[10, 10], '50%'],
      [[22, 22], '50%'],
    ]);
  });

  it('writes a callsign once per route, on its longest run, and none on a walked part', () => {
    const lines: LngLat[][] = [
      [
        [0, 0],
        [1, 0],
      ],
      [
        [0, 1],
        [1, 1],
        [2, 1],
      ],
    ];
    const routes = [
      { participantId: 'p1', callsign: 4, lines },
      { participantId: 'p1', callsign: 4, lines, walked: true },
    ];
    expect(summary(scanRouteLabelFeatures(routes))).toEqual([[[1, 1], '04']]);
  });
});
