import { hexCenter } from '@trace/geo';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { terrainTiles } from '../../db/schema';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import type { GridSource } from './terrain.grid';
import { importTerrain } from './terrain.import';
import { terrainAtCells, terrainAtPoint, terrainAtPoints } from './terrain.service';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(() => close());

const DEM_PIXEL = 1 / 3600;
const COVER_PIXEL = 1 / 12000;
const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;
/** The fixture: a 128 by 128 pixel block of the DEM (about 4 km) whose northwest corner is 35.0E, 32.0N. */
const X0 = 215 * 3600;
const Y0 = 58 * 3600;
const bbox = { west: 35, south: 32 - 128 * DEM_PIXEL, east: 35 + 128 * DEM_PIXEL, north: 32 };

/** Ground rising 2 m per pixel to the east (a gentle slope) with a pit of -50 m, and nothing (sea) in the south-west corner. */
const elevationAt = (x: number, y: number) => {
  const col = x - X0;
  const row = y - Y0;
  if (col < 10 && row > 118) return Number.NaN;
  return 100 + 2 * col - (col === 64 && row === 64 ? 150 : 0);
};
/** Cover by quarter of the block: trees in the west half, built up in the east half, water in the south-east corner. */
const coverAt = (x: number, y: number) => {
  const col = x - X0 * (DEM_PIXEL / COVER_PIXEL);
  const row = y - Y0 * (DEM_PIXEL / COVER_PIXEL);
  if (col >= 192 && row >= 192) return 80;
  return col < 192 ? 10 : 50;
};

function gridSource(pixel: number, at: (x: number, y: number) => number): GridSource {
  return {
    pixel,
    readWindow: async (x, y, width, height) => {
      const out = new Float32Array(width * height);
      for (let r = 0; r < height; r += 1) for (let c = 0; c < width; c += 1) out[r * width + c] = at(x + c, y + r);
      return out;
    },
  };
}

const sources = { dem: gridSource(DEM_PIXEL, elevationAt), landCover: gridSource(COVER_PIXEL, coverAt) };
const pixelCenter = (col: number, row: number): [number, number] => [
  35 + (col + 0.5) * DEM_PIXEL,
  32 - (row + 0.5) * DEM_PIXEL,
];

beforeAll(async () => {
  await db.delete(terrainTiles);
  await importTerrain(db, sources, { bbox, blockSize: 128, step: 3 });
});
afterAll(async () => {
  await db.delete(terrainTiles);
});

describe('terrainAtPoints', () => {
  it('returns the elevation of the source pixel the point is in', async () => {
    expect((await terrainAtPoint(db, pixelCenter(20, 20))).elevationM).toBe(140);
    expect((await terrainAtPoint(db, pixelCenter(100, 30))).elevationM).toBe(300);
    expect((await terrainAtPoint(db, pixelCenter(64, 64))).elevationM).toBe(78);
  });

  it('returns the slope in degrees: the east-rising plane is 2 m of rise over one pixel of run', async () => {
    const run = DEM_PIXEL * METERS_PER_DEGREE * Math.cos((32 * Math.PI) / 180);
    const expected = Math.round((Math.atan(2 / run) * 180) / Math.PI);
    const { slopeDeg } = await terrainAtPoint(db, pixelCenter(30, 30));
    expect(slopeDeg).toBe(expected);
    expect(slopeDeg).toBeGreaterThan(0);
  });

  it('returns the land cover class by name', async () => {
    expect((await terrainAtPoint(db, pixelCenter(10, 10))).landCover).toBe('tree');
    expect((await terrainAtPoint(db, pixelCenter(100, 10))).landCover).toBe('built');
    expect((await terrainAtPoint(db, pixelCenter(120, 120))).landCover).toBe('water');
  });

  it('sees the slope across the walls of a pit that is one pixel wide', async () => {
    const edge = await terrainAtPoint(db, pixelCenter(63, 64));
    expect(edge.slopeDeg).toBeGreaterThan(45);
  });

  it('has no elevation where the source has none, and nothing outside the imported area', async () => {
    expect(await terrainAtPoint(db, pixelCenter(2, 125))).toMatchObject({ elevationM: null, slopeDeg: null });
    expect(await terrainAtPoint(db, [34.0, 31.0])).toEqual({ elevationM: null, slopeDeg: null, landCover: null });
  });

  it('answers many points in order, and an empty list with an empty list', async () => {
    const points = [pixelCenter(20, 20), [34.0, 31.0], pixelCenter(100, 30)] as [number, number][];
    const got = await terrainAtPoints(db, points);
    expect(got.map((t) => t.elevationM)).toEqual([140, null, 300]);
    expect(await terrainAtPoints(db, [])).toEqual([]);
  });

  it('gives the terrain of a hex cell at its center', async () => {
    const origin = pixelCenter(64, 20);
    const [terrain] = await terrainAtCells(db, origin, [{ q: 0, r: 0 }]);
    expect(terrain).toEqual(await terrainAtPoint(db, hexCenter(origin, { q: 0, r: 0 })));
    expect(terrain?.elevationM).toBe(228);
  });
});

describe('terrain of 10,000 cells', () => {
  it('is answered in one query, in order, fast enough to take a whole polygon at once', async () => {
    const points: [number, number][] = [];
    for (let row = 0; row < 100; row += 1)
      for (let col = 0; col < 100; col += 1) points.push(pixelCenter(10 + col * 1.1, 10 + row * 1.1));
    const started = performance.now();
    const got = await terrainAtPoints(db, points);
    expect(performance.now() - started).toBeLessThan(2000);
    expect(got).toHaveLength(10_000);
    expect(got.every((t) => t.elevationM !== null && t.slopeDeg !== null && t.landCover !== null)).toBe(true);
    expect(got[0]?.elevationM).toBe(120);
    expect(got[99]?.elevationM).toBe(Math.round(100 + 2 * Math.floor(10 + 99 * 1.1 + 0.5)));
  });
});

describe('importTerrain', () => {
  beforeEach(async () => {
    await db.delete(terrainTiles);
  });

  it('refuses an area past 50 degrees of latitude, where the DEM grid changes', async () => {
    await expect(importTerrain(db, sources, { bbox: { ...bbox, north: 55 } })).rejects.toThrow(/50/);
    expect(await db.$count(terrainTiles)).toBe(0);
  });

  it('can run again on the same area without duplicating tiles', async () => {
    const first = await importTerrain(db, sources, { bbox, blockSize: 128, step: 3 });
    const second = await importTerrain(db, sources, { bbox, blockSize: 128, step: 3 });
    expect(second).toBe(first);
    expect(await db.$count(terrainTiles)).toBe(first);
    expect((await terrainAtPoint(db, pixelCenter(20, 20))).elevationM).toBe(140);
  });
});
