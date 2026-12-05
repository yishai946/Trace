import { distanceMeters } from '../geometry';
import type { LngLat } from '../types';

/** The track filter parameters: opening values like decision 101, tuned after field tests. */
export const TRACK_MAX_ACCURACY_METERS = 20;
export const TRACK_MAX_SPEED_METERS_PER_SECOND = 3;
export const TRACK_MAX_GAP_SECONDS = 60;
/** After this many samples in a row rejected as jumps, the next one starts a new run (the first fix was the bad one). */
const JUMPS_BEFORE_RESTART = 3;

/** One GPS fix. Extra fields of the caller's own type travel through unchanged. */
export interface TrackSample {
  position: LngLat;
  /** Milliseconds since the epoch. */
  recordedAt: number;
  /** Meters, as the phone reported it; absent when it did not. */
  accuracy?: number | null;
}

function accuracyOf(sample: TrackSample): number {
  return sample.accuracy ?? 0;
}

function isJump(from: TrackSample, to: TrackSample): boolean {
  const seconds = (to.recordedAt - from.recordedAt) / 1000;
  return distanceMeters(from.position, to.position) / seconds > TRACK_MAX_SPEED_METERS_PER_SECOND;
}

/** Whether the move stays inside what the phone's own accuracy cannot tell apart from standing still. */
function isWithinAccuracy(from: TrackSample, to: TrackSample): boolean {
  return distanceMeters(from.position, to.position) <= Math.max(accuracyOf(from), accuracyOf(to));
}

/** A weighted average with its neighbours (1, 2, 1) for the inside of a run; the ends stay as they were. */
function smooth<T extends TrackSample>(run: readonly T[]): T[] {
  return run.map((sample, i) => {
    const before = run[i - 1];
    const after = run[i + 1];
    if (!before || !after) return sample;
    const position: LngLat = [
      (before.position[0] + 2 * sample.position[0] + after.position[0]) / 4,
      (before.position[1] + 2 * sample.position[1] + after.position[1]) / 4,
    ];
    return { ...sample, position };
  });
}

/**
 * Cleans a searcher's GPS fixes into the runs the searcher really moved along. A fix with a poor accuracy is dropped;
 * a fix that stays inside the accuracy radius of the last kept one is not movement; a fix that would need more than
 * walking speed is a jump and is dropped; a long gap ends a run. Each run is then smoothed. The raw fixes are not
 * changed, and standing still with noisy fixes leaves almost no track (no dwell marker: that was decided against).
 */
export function filterTrack<T extends TrackSample>(samples: readonly T[]): T[][] {
  const ordered = [...samples].sort((a, b) => a.recordedAt - b.recordedAt);
  const runs: T[][] = [];
  let run: T[] = [];
  let jumps = 0;
  for (const sample of ordered) {
    if (sample.accuracy !== null && sample.accuracy !== undefined && sample.accuracy > TRACK_MAX_ACCURACY_METERS)
      continue;
    const last = run[run.length - 1];
    if (!last) {
      run = [sample];
      runs.push(run);
      continue;
    }
    const seconds = (sample.recordedAt - last.recordedAt) / 1000;
    if (seconds <= 0) continue;
    if (seconds > TRACK_MAX_GAP_SECONDS) {
      run = [sample];
      runs.push(run);
      jumps = 0;
    } else if (isWithinAccuracy(last, sample)) {
      // Noise around a standing searcher is not movement, and not a jump either, however fast it looks.
      jumps = 0;
    } else if (isJump(last, sample)) {
      jumps += 1;
      if (jumps >= JUMPS_BEFORE_RESTART) {
        run = [sample];
        runs.push(run);
        jumps = 0;
      }
    } else {
      run.push(sample);
      jumps = 0;
    }
  }
  return runs.filter((r) => r.length > 1).map(smooth);
}
