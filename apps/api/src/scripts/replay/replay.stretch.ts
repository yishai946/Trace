import { distanceMeters } from '@trace/geo';
import type { Ground, Run } from './replay.run';
import { LKP, STRETCH } from './replay.scenario';

/**
 * The share of the walkable cells of the stretch that were walked by each hour: steadier than one find cell, since it
 * does not turn on where exactly in the stretch the child was.
 */
export function stretchShares(ground: Ground, run: Run, hours: number[]): number[] {
  const keys = ground.cells
    .filter((cell) => {
      const meters = distanceMeters(LKP, cell.center);
      const east = (cell.center[0] - LKP[0]) * Math.cos((LKP[1] * Math.PI) / 180);
      const bearing = (Math.atan2(east, cell.center[1] - LKP[1]) * 180) / Math.PI;
      return (
        cell.sweepMeters > 0 &&
        meters >= STRETCH.minMeters &&
        meters <= STRETCH.maxMeters &&
        bearing >= STRETCH.minBearing &&
        bearing <= STRETCH.maxBearing
      );
    })
    .map((cell) => cell.key);
  return hours.map((hour) => {
    const coverage = run.steps.filter((step) => step.hour <= hour + 1e-6).at(-1)?.coverage;
    return coverage ? keys.filter((key) => coverage.has(key)).length / keys.length : 0;
  });
}
