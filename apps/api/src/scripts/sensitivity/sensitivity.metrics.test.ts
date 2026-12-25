import { describe, expect, it } from 'vitest';
import type { MapSnapshot } from './sensitivity.engine';
import { compareMaps, containmentCells, jaccard, spearman, zoneChances } from './sensitivity.metrics';

function snapshot(probabilities: number[], rowProbability = 0): MapSnapshot {
  return {
    keys: probabilities.map((_, index) => `${index},0`),
    probabilities,
    x: probabilities.map((_, index) => index * 100),
    y: probabilities.map(() => 0),
    rowProbability,
    radiiMeters: [100, 200, 300, 400],
  };
}

describe('sensitivity metrics', () => {
  it('finds the cells that hold half of the probability, the most likely first', () => {
    const map = snapshot([0.1, 0.4, 0.3, 0.2]);
    expect([...containmentCells(map, 0.5)].sort()).toEqual(['1,0', '2,0']);
    expect(containmentCells(map, 0.3)).toEqual(new Set(['1,0']));
  });

  it('measures the overlap of two sets', () => {
    expect(jaccard(new Set(['a', 'b']), new Set(['a', 'b']))).toBe(1);
    expect(jaccard(new Set(['a', 'b']), new Set(['b', 'c']))).toBeCloseTo(1 / 3, 9);
    expect(jaccard(new Set(), new Set())).toBe(1);
  });

  it('correlates ranks, with ties sharing their rank', () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1, 9);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1, 9);
    expect(spearman([1, 1, 1], [1, 2, 3])).toBe(1);
  });

  it('adds the cells of each zone, 8 sectors by 5 bands', () => {
    const map = snapshot([0.2, 0.2, 0.2, 0.2, 0.2]);
    const zones = zoneChances(map, map.radiiMeters);
    expect(zones).toHaveLength(40);
    expect(zones.reduce((sum, chance) => sum + chance, 0)).toBeCloseTo(1, 9);
  });

  it('says nothing moved for the same map and how much moved for a different one', () => {
    const base = snapshot([0.5, 0.3, 0.1], 0.1);
    const same = compareMaps(base, base);
    expect(same).toMatchObject({ moved: 0, overlap50: 1, maxZoneShift: 0, restOfWorldShift: 0 });
    const other = compareMaps(base, snapshot([0.3, 0.3, 0.1], 0.3));
    expect(other.moved).toBeCloseTo(0.2, 9);
    expect(other.restOfWorldShift).toBeCloseTo(20, 9);
  });

  it('counts a cell the other map does not have as moved probability', () => {
    const base = snapshot([0.5, 0.5]);
    const wider = { ...snapshot([0.4, 0.4, 0.2]) };
    expect(compareMaps(base, wider).moved).toBeCloseTo(0.2, 9);
  });
});
