import { describe, expect, it } from 'vitest';
import turfArea from '@turf/area';
import {
  coveragePercent,
  coveragePercentOfArea,
  extendSearchedArea,
  searchedArea,
  type CoveragePoint,
  type SearchedArea,
} from '.';
import type { LngLat, Polygon } from '../types';

const METERS_PER_DEGREE = 111_320;
const START = Date.UTC(2026, 0, 1);

function at(east: number, north: number): LngLat {
  return [35 + east / (METERS_PER_DEGREE * Math.cos((32 * Math.PI) / 180)), 32 + north / METERS_PER_DEGREE];
}

const polygon: Polygon = {
  type: 'Polygon',
  coordinates: [[at(0, 0), at(200, 0), at(200, 200), at(0, 200), at(0, 0)]],
};

/** A back-and-forth sweep: lanes 15 m apart, one point every 5 s, with a gap and a bad fix in the middle. */
function sweep(): CoveragePoint[] {
  const points: CoveragePoint[] = [];
  let i = 0;
  for (let lane = 0; lane < 12; lane += 1) {
    for (let n = 0; n <= 200; n += 10) {
      const north = lane % 2 === 0 ? n : 200 - n;
      const bad = lane === 5 && n === 100;
      points.push({
        position: at(10 + lane * 15, north),
        recordedAt: START + i * 5000 + (lane === 7 && n === 60 ? 120_000 : 0),
        accuracy: bad ? 80 : 5,
        context: lane === 9 && n === 0 ? 'safety' : 'search',
      });
      i += 1;
    }
  }
  return points;
}

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function extendAll(points: readonly CoveragePoint[], size: number): SearchedArea | null {
  let area: SearchedArea | null = null;
  let cursor: CoveragePoint | null = null;
  for (const batch of chunks(points, size)) ({ area, cursor } = extendSearchedArea(area, cursor, batch));
  return area;
}

describe('extendSearchedArea', () => {
  const points = sweep();
  const whole = searchedArea([{ points }]);

  it('gives the same ground as counting every point at once, whatever the batch size', () => {
    const wholeSize = whole ? turfArea(whole) : 0;
    for (const size of [1, 7, 25, 1000]) {
      const area = extendAll(points, size);
      // Buffering a run in pieces rounds its joins a little differently: well under 0.1 % of the area.
      expect(Math.abs((area ? turfArea(area) : 0) - wholeSize) / wholeSize).toBeLessThan(0.001);
      // A whole percent is a floor, so a hair of rounding can move it by one.
      expect(
        Math.abs(coveragePercentOfArea(polygon, area) - coveragePercent(polygon, [{ points }])),
      ).toBeLessThanOrEqual(1);
    }
    // Buffers the whole sweep four times: about 1 s alone, past the default 5 s when CI runs every package at once.
  }, 30_000);

  it('counts the segment that joins two batches', () => {
    const [a, b] = [
      { position: at(50, 0), recordedAt: START, accuracy: 5, context: 'search' as const },
      { position: at(50, 10), recordedAt: START + 5000, accuracy: 5, context: 'search' as const },
    ];
    const first = extendSearchedArea(null, null, [a]);
    expect(first.area).toBeNull();
    const second = extendSearchedArea(first.area, first.cursor, [b]);
    expect(
      Math.abs(coveragePercentOfArea(polygon, second.area) - coveragePercent(polygon, [{ points: [a, b] }])),
    ).toBeLessThanOrEqual(1);
    expect(second.area).not.toBeNull();
  });

  it('leaves everything as it was when there are no new points', () => {
    const start = extendSearchedArea(null, null, points.slice(0, 5));
    expect(extendSearchedArea(start.area, start.cursor, [])).toEqual(start);
  });

  it('adds the strips of several searchers on the same ground', () => {
    const other = points.map((p): CoveragePoint => ({ ...p, position: [p.position[0] + 0.0004, p.position[1]] }));
    const both = coveragePercent(polygon, [{ points }, { points: other }]);
    expect(both).toBeGreaterThan(coveragePercent(polygon, [{ points }]));
  });
});
