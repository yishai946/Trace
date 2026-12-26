import { describe, expect, it } from 'vitest';
import { cellsWithinRadius } from '../probabilityGrid';
import type { LngLat } from '../types';
import { hexRegionRings } from './index';

const ORIGIN: LngLat = [34.78, 32.08];
const SIZE = 10;

describe('hexRegionRings', () => {
  it('outlines one cell with its six corners, closed', () => {
    const rings = hexRegionRings(ORIGIN, [{ q: 0, r: 0 }], SIZE);
    expect(rings).toHaveLength(1);
    expect(rings[0]).toHaveLength(7);
    expect(rings[0]?.[0]).toEqual(rings[0]?.[6]);
  });

  it('outlines two touching cells as one ring of ten corners', () => {
    const rings = hexRegionRings(
      ORIGIN,
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
      SIZE,
    );
    expect(rings).toHaveLength(1);
    expect(rings[0]).toHaveLength(11);
  });

  it('gives each separate piece its own ring', () => {
    const rings = hexRegionRings(
      ORIGIN,
      [
        { q: 0, r: 0 },
        { q: 5, r: 0 },
      ],
      SIZE,
    );
    expect(rings).toHaveLength(2);
  });

  it('outlines a disc of cells with a single ring, and a ring of cells with a hole as two', () => {
    const disc = cellsWithinRadius(ORIGIN, 80, SIZE);
    expect(hexRegionRings(ORIGIN, disc, SIZE)).toHaveLength(1);
    const centerless = disc.filter((cell) => cell.q !== 0 || cell.r !== 0);
    expect(hexRegionRings(ORIGIN, centerless, SIZE)).toHaveLength(2);
  });

  it('gives nothing for no cells', () => {
    expect(hexRegionRings(ORIGIN, [], SIZE)).toEqual([]);
  });
});
