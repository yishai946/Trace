import { describe, expect, it } from 'vitest';
import { bboxAround, bboxContains, terrainAreaFor, terrainReachMeters } from './area';

const CENTER: [number, number] = [35.0, 31.5];
const metersNorth = (box: { north: number }) => (box.north - CENTER[1]) * 111_195;

describe('terrainReachMeters', () => {
  it('adds 20% to the radius and then a margin of a quarter, at least 2 km', () => {
    expect(terrainReachMeters(10_000)).toBeCloseTo(15_000);
    expect(terrainReachMeters(1_000)).toBeCloseTo(3_200); // 1,200 m + the 2 km minimum
  });
});

describe('terrainAreaFor', () => {
  it('covers the whole reach of the heat map around the center, for a very large radius too', () => {
    const area = terrainAreaFor({ center: CENTER, radius95Meters: 60_000 });
    expect(metersNorth(area)).toBeGreaterThanOrEqual(60_000 * 1.2);
    expect(bboxContains(area, bboxAround(CENTER, 60_000 * 1.2))).toBe(true);
  });

  it('grows to hold a search area outside the heat map, with a margin', () => {
    const far: [number, number][] = [
      [35.5, 31.5],
      [35.52, 31.5],
      [35.52, 31.52],
    ];
    const without = terrainAreaFor({ center: CENTER, radius95Meters: 5_000 });
    const area = terrainAreaFor({ center: CENTER, radius95Meters: 5_000, polygons: [far] });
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
