import { describe, expect, it } from 'vitest';
import { hexRegionRings } from '../hexRegion';
import { cellsWithinRadius } from '../probabilityGrid';
import type { LngLat } from '../types';
import { ringOrientation, simplifiedPolygon, simplifyRing } from './index';

const ORIGIN: LngLat = [34.78, 32.08];
const disc = () => cellsWithinRadius(ORIGIN, 1000, 40);
const outline = () => hexRegionRings(ORIGIN, disc(), 40)[0] ?? [];

describe('simplifyRing', () => {
  it('drops the points that lie within the tolerance of the line between their neighbors', () => {
    const ring: LngLat[] = [
      [0, 0],
      [0.5, 0.000001],
      [1, 0],
      [1, 1],
      [0, 0],
    ];
    expect(simplifyRing(ring, 10)).toHaveLength(4);
  });

  it('keeps a small ring as it is', () => {
    const triangle: LngLat[] = [
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 0],
    ];
    expect(simplifyRing(triangle, 100)).toEqual(triangle);
  });

  it('gives a hex outline far fewer points, still closed', () => {
    const ring = outline();
    const simpler = simplifyRing(ring, 30);
    expect(simpler.length).toBeLessThan(ring.length / 2);
    expect(simpler[0]).toEqual(simpler[simpler.length - 1]);
  });
});

describe('simplifiedPolygon', () => {
  it('is a valid polygon with fewer points than the outline', () => {
    const polygon = simplifiedPolygon(outline(), 30);
    expect(polygon?.coordinates[0]?.length).toBeLessThan(outline().length);
  });

  it('is null for a ring that crosses itself', () => {
    const bowtie: LngLat[] = [
      [0, 0],
      [1, 1],
      [1, 0],
      [0, 1],
      [0, 0],
    ];
    expect(simplifiedPolygon(bowtie, 1)).toBeNull();
  });
});

describe('ringOrientation', () => {
  it('is positive for the outline of a region and negative for the outline of a hole', () => {
    const rings = hexRegionRings(
      ORIGIN,
      disc().filter((c) => c.q !== 0 || c.r !== 0),
      40,
    );
    const signs = rings.map((ring) => Math.sign(ringOrientation(ring))).sort();
    expect(signs).toEqual([-1, 1]);
  });
});

describe('simplifiedPolygon with holes and a check', () => {
  const hole = (): LngLat[] => hexRegionRings(ORIGIN, cellsWithinRadius(ORIGIN, 300, 40), 40)[0] ?? [];

  it('keeps a hole as its own ring', () => {
    const polygon = simplifiedPolygon(outline(), 20, { holes: [[...hole()].reverse()] });
    expect(polygon?.coordinates).toHaveLength(2);
  });

  it('uses a finer outline when the check refuses the first', () => {
    const tried: number[] = [];
    const polygon = simplifiedPolygon(outline(), 40, {
      accept: (p) => {
        tried.push(p.coordinates[0]?.length ?? 0);
        return tried.length > 1;
      },
    });
    expect(polygon).not.toBeNull();
    expect(tried[1]).toBeGreaterThan(tried[0] ?? 0);
  });
});
