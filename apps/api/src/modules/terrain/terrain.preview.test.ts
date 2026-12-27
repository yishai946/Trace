import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '../../db';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import type { TerrainSources } from './terrain.onDemand';
import { previewGround } from './terrain.preview';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(() => close());
beforeEach(async () => {
  await db.execute(sql`truncate terrain_tiles, terrain_osm_chunks restart identity`);
});

const constant = (pixel: number, value: number, delayMs = 0) => ({
  pixel,
  readWindow: async (_x: number, _y: number, w: number, h: number) => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    return new Float32Array(w * h).fill(value);
  },
});
const sources = (delayMs = 0): TerrainSources => ({
  raster: { dem: constant(1 / 3600, 100, delayMs), landCover: constant(1 / 12000, 50, delayMs) },
  osm: async () => {
    throw new Error('the ground does not need OpenStreetMap');
  },
});
const tiles = async () => Number((await db.execute<{ n: string }>(sql`select count(*) as n from terrain_tiles`))[0]?.n);

describe('previewGround', () => {
  const point: [number, number] = [35.2, 31.77];

  it('loads the tiles around a point and infers the ground, leaving them stored', async () => {
    expect((await previewGround(db, sources(), point))?.type).toBe('urban');
    expect(await tiles()).toBeGreaterThan(0);
  });

  it('answers null without sources, and does not load', async () => {
    expect(await previewGround(db, undefined, point)).toBeNull();
    expect(await tiles()).toBe(0);
  });

  it('answers null when the load is slower than the wait, and the load still finishes', async () => {
    expect(await previewGround(db, sources(150), [35.5, 32.1], { waitMs: 20 })).toBeNull();
    await vi.waitFor(async () => expect(await tiles()).toBeGreaterThan(0), { timeout: 5000 });
  });

  it('answers null and reports when the source fails', async () => {
    const failing: TerrainSources = {
      raster: {
        dem: { pixel: 1 / 3600, readWindow: async () => Promise.reject(new Error('down')) },
        landCover: constant(1 / 12000, 50),
      },
      osm: async () => [],
    };
    const errors: unknown[] = [];
    expect(await previewGround(db, failing, [35.8, 32.5], { log: (e) => errors.push(e) })).toBeNull();
    expect(errors).toHaveLength(1);
  });
});
