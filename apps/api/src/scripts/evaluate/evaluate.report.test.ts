import { describe, expect, it } from 'vitest';
import type { Location } from './evaluate.metrics';
import { comparisonLines, summaryTable } from './evaluate.report';
import type { CaseResult, ModelResult } from './evaluate.run';

const where = (areaKm2: number, massAbove: number): Location => ({
  inRange: true,
  percentile: 0.1,
  areaKm2,
  massAbove,
  level: 0.5,
});
const model = (areaKm2: number, massAbove: number): ModelResult => ({
  exact: where(areaKm2, massAbove),
  tolerant: where(areaKm2, massAbove),
});
const result = (id: string, rings: ModelResult, map: ModelResult): CaseResult => ({
  id,
  categoryId: 'hiker',
  terrainType: 'dry-mountain',
  distanceMeters: 1000,
  radius95Meters: 5000,
  cellSizeMeters: 100,
  layers: { slope: true, landCover: true },
  foundCellWeight: 1,
  rings,
  map,
});

describe('report', () => {
  const results = [result('IL-1', model(4, 0.4), model(2, 0.1)), result('IL-2', model(1, 0.1), model(3, 0.6))];
  const pick = (m: ModelResult) => m.exact;

  it('counts the cases inside each containment area', () => {
    const table = summaryTable(results, pick);
    expect(table).toContain('| 25% | 1/2 (1%-99%) | 1/2 (1%-99%) |');
    expect(table).toContain('| 50% | 2/2 (16%-100%) | 1/2 (1%-99%) |');
  });

  it('says which model needed less area', () => {
    const lines = comparisonLines(results, pick);
    expect(lines).toContain('smaller area in 1 of 2 cases, a larger one in 1, the same in 0');
    expect(lines).toContain('rings 2.50 / 2.50, map 2.50 / 2.50');
  });

  it('leaves a case outside the mapped area out of the area comparison', () => {
    const outside: Location = { inRange: false, percentile: null, areaKm2: null, massAbove: null, level: null };
    const far = result('IL-3', { exact: outside, tolerant: outside }, { exact: outside, tolerant: outside });
    const lines = comparisonLines([...results, far], pick);
    expect(lines).toContain('smaller area in 1 of 2 cases, a larger one in 1, the same in 0');
    expect(lines).toContain('1 case fell outside the mapped area and is left out of both figures');
  });
});
