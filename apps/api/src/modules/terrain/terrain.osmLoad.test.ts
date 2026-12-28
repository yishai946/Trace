import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '../../db';
import { terrainOsmChunks } from '../../db/schema';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { loadOsm } from './terrain.osmLoad';
import { databaseLimitBytes } from './terrain.room';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(() => close());

/** Ten blocks in one row. */
const BOX = { west: 35.01, south: 31.51, east: 35.99, north: 31.59 };
const stored = async () => (await db.select({ key: terrainOsmChunks.key }).from(terrainOsmChunks)).length;
const busy = () => Promise.reject(new Error('HTTP 504'));

beforeEach(async () => {
  await db.execute(sql`truncate terrain_osm_chunks`);
});

describe('loading the OpenStreetMap blocks', () => {
  it('goes on after a block that fails, and asks only for that one the next time', async () => {
    const fetch = vi.fn(async () => []).mockImplementationOnce(busy);
    await expect(loadOsm(db, BOX, { fetch, pauseMs: 0 })).rejects.toThrow('1 OpenStreetMap blocks failed');
    expect(await stored()).toBe(9);
    fetch.mockClear();
    await loadOsm(db, BOX, { fetch, pauseMs: 0 });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await stored()).toBe(10);
  });

  it('stops asking when block after block fails', async () => {
    const fetch = vi.fn(busy);
    await expect(loadOsm(db, BOX, { fetch, pauseMs: 0 })).rejects.toThrow('HTTP 504');
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it('asks for nothing once the database reaches its limit', async () => {
    const fetch = vi.fn(async () => []);
    await expect(loadOsm(db, BOX, { fetch, pauseMs: 0, maxDatabaseBytes: 1 })).rejects.toThrow('size of its disk');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('the database limit', () => {
  it('is the disk’s in production, none elsewhere, and the variable wins', () => {
    expect(databaseLimitBytes('production', undefined)).toBe(290 * 1024 * 1024);
    expect(databaseLimitBytes('development', undefined)).toBeUndefined();
    expect(databaseLimitBytes('production', 1000)).toBe(1000 * 1024 * 1024);
  });
});
