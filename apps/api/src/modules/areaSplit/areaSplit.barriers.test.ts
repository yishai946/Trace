import { barrierKey, hexCenter, type LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { barrierEdgesOf } from './areaSplit.barriers';

const ORIGIN: LngLat = [35.1, 31.8];
const SIZE = 24;

describe('barrierEdgesOf', () => {
  it('marks the edges a line crosses between touching cells', () => {
    const a = hexCenter(ORIGIN, { q: 0, r: 0 }, SIZE);
    const b = hexCenter(ORIGIN, { q: 3, r: 0 }, SIZE);
    const edges = barrierEdgesOf([[a, b]], ORIGIN, SIZE);
    expect(edges.has(barrierKey({ q: 0, r: 0 }, { q: 1, r: 0 }))).toBe(true);
    expect(edges.has(barrierKey({ q: 1, r: 0 }, { q: 2, r: 0 }))).toBe(true);
    expect(edges.has(barrierKey({ q: 2, r: 0 }, { q: 3, r: 0 }))).toBe(true);
  });

  it('marks nothing for a line inside one cell, or for no line', () => {
    const a = hexCenter(ORIGIN, { q: 0, r: 0 }, SIZE);
    const near: LngLat = [a[0] + 0.00001, a[1]];
    expect(barrierEdgesOf([[a, near]], ORIGIN, SIZE).size).toBe(0);
    expect(barrierEdgesOf([], ORIGIN, SIZE).size).toBe(0);
  });
});
