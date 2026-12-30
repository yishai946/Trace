import { cellKey, hexCenter, probabilityOfDetection } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import type { Ground, Run } from './replay.run';
import { LKP } from './replay.scenario';
import { scoreRun } from './replay.score';
import { stretchShares } from './replay.stretch';

const SIZE = 100;
/** A cell about `north` cells north of the last known point. */
const cellAt = (north: number) => {
  const cell = { q: -Math.round(north / 2), r: north };
  return { cell, key: cellKey(cell), center: hexCenter(LKP, cell, SIZE), areaSquareMeters: 1e4, sweepMeters: 50 };
};
const groundWith = (cells: ReturnType<typeof cellAt>[]): Ground => ({
  cells,
  origin: LKP,
  sizeMeters: SIZE,
  mapAt: async () => new Map(),
});
const step = (hour: number, key: string, coverage: number) => ({
  hour,
  touched: new Set([key]),
  coverage: new Map([[key, coverage]]),
  searchedKm2: hour,
});

describe('scoreRun', () => {
  const find = cellAt(5);
  const run: Run = { steps: [step(1, find.key, 1), step(2, find.key, 1.5), step(3, find.key, 2.5)], snapshots: [] };

  it('counts only what was walked after the child arrived', () => {
    const score = scoreRun(groundWith([find]), run, find.center, 1, [1, 2, 3]);
    expect(score.reachedHour).toBe(2);
    expect(score.searchedKm2).toBe(2);
    expect(score.detected).toEqual([0, probabilityOfDetection(0.5), probabilityOfDetection(1.5)]);
    expect(score.halfHour).toBe(3);
  });

  it('never reaches a cell that was walked only before the child got there', () => {
    expect(scoreRun(groundWith([find]), run, find.center, 3, [3]).reachedHour).toBeNull();
  });
});

describe('stretchShares', () => {
  it('counts the walked share of the cells of the stretch only', () => {
    const near = cellAt(1);
    const inside = cellAt(28);
    const other = cellAt(30);
    const run: Run = { steps: [step(1, near.key, 1), step(2, inside.key, 1)], snapshots: [] };
    expect(stretchShares(groundWith([near, inside, other]), run, [1, 2])).toEqual([0, 0.5]);
  });
});
