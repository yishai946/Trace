import { cellKey, hexOfPointAtSize, probabilityOfDetection, type LngLat } from '@trace/geo';
import type { Ground, Run } from './replay.run';

export interface Score {
  /** When the child's cell was first walked with the child there; null when it never was. */
  reachedHour: number | null;
  searchedKm2: number | null;
  /** The chance the child had been detected by each hour asked for. */
  detected: number[];
  /** When that chance passed one half. */
  halfHour: number | null;
}

/** Scores a run against one find point and arrival time: only coverage walked after the child got there counts. */
export function scoreRun(ground: Ground, run: Run, point: LngLat, arrival: number, hours: number[]): Score {
  const key = cellKey(hexOfPointAtSize(ground.origin, point, ground.sizeMeters));
  let before = 0;
  let after = 0;
  const score: Score = { reachedHour: null, searchedKm2: null, detected: [], halfHour: null };
  const series: { hour: number; chance: number }[] = [];
  for (const step of run.steps) {
    const coverage = step.coverage.get(key) ?? 0;
    if (step.hour <= arrival) before = coverage;
    else after = coverage - before;
    const chance = probabilityOfDetection(after);
    series.push({ hour: step.hour, chance });
    if (step.hour > arrival && step.touched.has(key) && score.reachedHour === null) {
      score.reachedHour = step.hour;
      score.searchedKm2 = step.searchedKm2;
    }
    if (chance >= 0.5) score.halfHour ??= step.hour;
  }
  score.detected = hours.map((h) => series.filter((s) => s.hour <= h + 1e-6).at(-1)?.chance ?? 0);
  return score;
}
