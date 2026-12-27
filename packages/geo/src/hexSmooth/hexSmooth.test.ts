import { describe, expect, it } from 'vitest';
import { cellKey } from '../hexGrid';
import { smoothHexRegion } from './index';

const disc = (radius: number) => {
  const cells = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) cells.push({ q, r });
  }
  return cells;
};

describe('smoothHexRegion', () => {
  it('fills a one-cell hole and keeps the rest', () => {
    const region = disc(3).filter((cell) => !(cell.q === 1 && cell.r === 0));
    const keys = new Set(smoothHexRegion(region).map(cellKey));
    expect(keys.has(cellKey({ q: 1, r: 0 }))).toBe(true);
    expect(keys.size).toBe(disc(3).length);
  });

  it('removes an island of fewer cells than the minimum', () => {
    const island = [
      { q: 20, r: 0 },
      { q: 21, r: 0 },
    ];
    const keys = new Set(smoothHexRegion([...disc(3), ...island]).map(cellKey));
    expect(keys.has(cellKey({ q: 20, r: 0 }))).toBe(false);
    expect(keys.size).toBe(disc(3).length);
  });

  it('leaves an outer notch of one cell filled but does not grow a convex region', () => {
    expect(smoothHexRegion(disc(2))).toHaveLength(disc(2).length);
  });

  it('keeps a region of fewer cells than the minimum, since it is the whole region', () => {
    expect(smoothHexRegion([{ q: 0, r: 0 }])).toEqual([{ q: 0, r: 0 }]);
  });

  it('gives an empty region back empty', () => {
    expect(smoothHexRegion([])).toEqual([]);
  });
});
