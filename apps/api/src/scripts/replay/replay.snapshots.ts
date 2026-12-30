import { hexCorners } from '@trace/geo';
import type { Ground, Snapshot } from './replay.run';
import { FIND_POINTS, LKP } from './replay.scenario';

/** The map of each snapshot as plain data: per cell its outline, what is left to search and whether it was walked. */
export function snapshotsJson(ground: Ground, snapshots: Snapshot[], clock: (hour: number) => string): string {
  return JSON.stringify({
    lkp: LKP,
    finds: FIND_POINTS,
    shots: snapshots.map((shot) => ({
      time: clock(shot.hour),
      cells: ground.cells.map((cell) => ({
        ring: hexCorners(ground.origin, cell.cell, ground.sizeMeters),
        left: (shot.map.get(cell.key) ?? 0) * Math.exp(-(shot.coverage.get(cell.key) ?? 0)),
        walked: shot.coverage.has(cell.key),
      })),
    })),
  });
}
