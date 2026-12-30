import { bearingDegrees, distanceMeters } from '@trace/geo';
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
      // -180 to 180, so that a stretch that starts just west of north is one range.
      const bearing = ((bearingDegrees(LKP, cell.center) + 180) % 360) - 180;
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
