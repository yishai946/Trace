import { barrierKey, hexCenter, type LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { barrierEdgesOf } from './areaSplit.barriers';

const ORIGIN: LngLat = [35.1, 31.8];
const SIZE = 24;
const center = (q: number, r: number) => hexCenter(ORIGIN, { q, r }, SIZE);

describe('barrierEdgesOf', () => {
  it('separates the two rows a line runs between, and not the cells along it', () => {
    const upper = center(0, 0);
    const lower = center(0, 1);
    const lat = (upper[1] + lower[1]) / 2;
    const edges = barrierEdgesOf(
      [
        [
          [upper[0] - 0.002, lat],
          [upper[0] + 0.002, lat],
        ],
      ],
      ORIGIN,
      SIZE,
    );
    expect(edges.has(barrierKey({ q: 0, r: 0 }, { q: 0, r: 1 }))).toBe(true);
    expect(edges.has(barrierKey({ q: 0, r: 0 }, { q: -1, r: 1 }))).toBe(true);
    expect(edges.has(barrierKey({ q: 0, r: 0 }, { q: 1, r: 0 }))).toBe(false);
  });

  it('separates two side-by-side cells with a line between them', () => {
    const left = center(0, 0);
    const right = center(1, 0);
    const lng = (left[0] + right[0]) / 2;
    const edges = barrierEdgesOf(
      [
        [
          [lng, left[1] - 0.001],
          [lng, left[1] + 0.001],
        ],
      ],
      ORIGIN,
      SIZE,
    );
    expect(edges.has(barrierKey({ q: 0, r: 0 }, { q: 1, r: 0 }))).toBe(true);
  });

  it('marks nothing for no line', () => {
    expect(barrierEdgesOf([], ORIGIN, SIZE).size).toBe(0);
  });
});
