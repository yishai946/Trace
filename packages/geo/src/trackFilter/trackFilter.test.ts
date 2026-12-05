import { describe, expect, it } from 'vitest';
import { distanceMeters } from '../geometry';
import type { LngLat } from '../types';
import { TRACK_MAX_ACCURACY_METERS, TRACK_MAX_GAP_SECONDS, filterTrack, type TrackSample } from './index';

const ORIGIN: LngLat = [34.78, 32.08];
const METERS_PER_DEGREE_LAT = 111_195;

/** A point `north` meters north of the origin, `seconds` after the start. */
function at(north: number, seconds: number, accuracy: number | null = 5): TrackSample {
  return { position: [ORIGIN[0], ORIGIN[1] + north / METERS_PER_DEGREE_LAT], recordedAt: seconds * 1000, accuracy };
}

function walk(count: number, metersPerStep = 5, secondsPerStep = 5): TrackSample[] {
  return Array.from({ length: count }, (_, i) => at(i * metersPerStep, i * secondsPerStep));
}

describe('filterTrack', () => {
  it('keeps a normal walk as one run', () => {
    const runs = filterTrack(walk(12));
    expect(runs).toHaveLength(1);
    expect(runs[0]?.length).toBeGreaterThanOrEqual(10);
  });

  it('drops a sample whose accuracy is worse than the limit and keeps the limit itself', () => {
    const bad = [at(0, 0), at(40, 20, TRACK_MAX_ACCURACY_METERS + 1), at(60, 30)];
    expect(
      filterTrack(bad)
        .flat()
        .some((s) => s.recordedAt === 20_000),
    ).toBe(false);
    const limit = [at(0, 0), at(40, 20, TRACK_MAX_ACCURACY_METERS), at(60, 30)];
    expect(
      filterTrack(limit)
        .flat()
        .some((s) => s.recordedAt === 20_000),
    ).toBe(true);
  });

  it('keeps a sample without an accuracy', () => {
    expect(filterTrack([at(0, 0, null), at(10, 5, null)]).flat()).toHaveLength(2);
  });

  it('does not turn a searcher standing still with GPS noise into a track', () => {
    const noisy = Array.from({ length: 40 }, (_, i) => at(i % 2 === 0 ? 0 : 6, i * 5, 12));
    const length = filterTrack(noisy)
      .map((run) =>
        run.reduce(
          (sum, s, i) => (i === 0 ? 0 : sum + distanceMeters(run[i - 1]?.position ?? s.position, s.position)),
          0,
        ),
      )
      .reduce((a, b) => a + b, 0);
    expect(length).toBeLessThan(10);
  });

  it('does not count slow real walking as noise', () => {
    // 1.5 m/s with accuracy 8 m: each step is below the radius, together they leave it.
    const slow = Array.from({ length: 40 }, (_, i) => at(i * 7.5, i * 5, 8));
    const runs = filterTrack(slow);
    const last = runs.flat().at(-1);
    expect(last).toBeDefined();
    expect(distanceMeters(ORIGIN, last?.position ?? ORIGIN)).toBeGreaterThan(200);
  });

  it('drops an impossible jump and carries on with the walk', () => {
    const samples = walk(10);
    samples[5] = at(500, 25);
    const kept = filterTrack(samples).flat();
    expect(kept.some((s) => s.recordedAt === 25_000)).toBe(false);
    expect(kept.some((s) => s.recordedAt === 30_000)).toBe(true);
  });

  it('accepts a walk just under the speed limit', () => {
    const fast = [at(0, 0), at(14.5, 5), at(29, 10), at(43.5, 15)];
    expect(filterTrack(fast).flat().length).toBe(4);
  });

  it('starts again after three jumps in a row instead of rejecting everything after a bad first fix', () => {
    const samples = [at(900, 0), ...Array.from({ length: 10 }, (_, i) => at(i * 5, 5 + i * 5))];
    const kept = filterTrack(samples).flat();
    expect(kept.some((s) => s.recordedAt === 50_000)).toBe(true);
  });

  it('ends a run at a long gap and starts a new one', () => {
    const second = walk(6).map((s) => ({
      ...s,
      recordedAt: s.recordedAt + (TRACK_MAX_GAP_SECONDS + 100) * 1000 + 30_000,
    }));
    const runs = filterTrack([...walk(6), ...second]);
    expect(runs).toHaveLength(2);
  });

  it('sorts unordered samples and keeps extra fields', () => {
    const samples = walk(6)
      .map((s) => ({ ...s, context: 'search' as const }))
      .reverse();
    const runs = filterTrack(samples);
    expect(runs[0]?.[0]?.context).toBe('search');
    const times = runs.flat().map((s) => s.recordedAt);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('smooths the middle of a run and leaves its ends where they were', () => {
    const zigzag = [0, 6, 0, 6, 0, 6, 0].map((east, i) => ({
      position: [ORIGIN[0] + east / 94_000, ORIGIN[1] + (i * 8) / METERS_PER_DEGREE_LAT] as LngLat,
      recordedAt: i * 5000,
      accuracy: 2,
    }));
    const run = filterTrack(zigzag)[0] ?? [];
    expect(run[0]?.position).toEqual(zigzag[0]?.position);
    expect(run.at(-1)?.position).toEqual(zigzag.at(-1)?.position);
    const middle = run[2]?.position ?? ORIGIN;
    expect(Math.abs(middle[0] - ORIGIN[0]) * 94_000).toBeLessThan(6);
  });

  it('does not read fast noise inside the accuracy radius as jumps', () => {
    const noisy = [
      at(0, 0, 12),
      ...Array.from({ length: 12 }, (_, i) => at(i % 2 === 0 ? 8 : 0, 1 + i * 2, 12)),
      at(30, 40, 12),
    ];
    expect(filterTrack(noisy)).toHaveLength(1);
  });

  it('counts only jumps in a row toward a restart', () => {
    const samples = [
      at(0, 0),
      at(200, 5),
      at(0, 10, 12),
      at(200, 15),
      at(0, 20, 12),
      at(200, 25),
      at(10, 30),
      at(20, 35),
    ];
    const runs = filterTrack(samples);
    expect(runs).toHaveLength(1);
    expect(runs[0]?.some((s) => s.recordedAt === 25_000)).toBe(false);
  });

  it('does not change its input', () => {
    const samples = walk(6).reverse();
    const copy = JSON.parse(JSON.stringify(samples));
    filterTrack(samples);
    expect(samples).toEqual(copy);
  });

  it('returns nothing for no samples', () => {
    expect(filterTrack([])).toEqual([]);
  });
});
