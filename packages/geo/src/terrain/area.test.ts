import { describe, expect, it } from 'vitest';
import { TERRAIN_REACH_MAX_METERS, bboxContains, terrainAreaFor, terrainReachMeters } from './area';

const CENTER: [number, number] = [35.0, 31.5];
const metersNorth = (box: { north: number }) => (box.north - CENTER[1]) * 111_195;

describe('terrainReachMeters', () => {
  it('adds 20% to the radius and then a margin of a quarter, at least 2 km', () => {
    expect(terrainReachMeters(10_000)).toBeCloseTo(15_000);
    expect(terrainReachMeters(1_000)).toBeCloseTo(3_200); // 1,200 m + the 2 km minimum
    expect(terrainReachMeters(25_000)).toBe(TERRAIN_REACH_MAX_METERS);
  });
});

describe('terrainAreaFor', () => {
  it('stops at 15 km from the center, however large the radius', () => {
    const area = terrainAreaFor({ center: CENTER, radius95Meters: 60_000 });
    expect(metersNorth(area)).toBeCloseTo(TERRAIN_REACH_MAX_METERS, -1);
  });

  it('grows to hold a search area outside the heat map, with a margin', () => {
    const far: [number, number][] = [
      [35.5, 31.5],
      [35.52, 31.5],
      [35.52, 31.52],
    ];
    const without = terrainAreaFor({ center: CENTER, radius95Meters: 5_000 });
    const area = terrainAreaFor({ center: CENTER, radius95Meters: 5_000, polygons: [far] });
    // About 47 km east of the center, past the limit.
    expect(area.east).toBeGreaterThan(35.52);
    expect(area.west).toBeCloseTo(without.west);
    expect(bboxContains(area, without)).toBe(true);
  });

  it('moves with a new center: the area around the new point is covered', () => {
    const moved = terrainAreaFor({ center: [35.2, 31.7], radius95Meters: 5_000 });
    expect(moved.west).toBeLessThan(35.2);
    expect(moved.north).toBeGreaterThan(31.7);
  });
});
