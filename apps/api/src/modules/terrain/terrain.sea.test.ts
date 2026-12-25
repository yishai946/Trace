import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from './fixtures';
import { seaAtPoints } from './terrain.sea';

const { db, close } = createDb(TEST_DATABASE_URL);

describe('seaAtPoints', () => {
  beforeAll(async () => {
    await clearTerrain(db);
    await insertTerrainFixture(db, ASHKELON_DUNES);
  });
  afterAll(async () => {
    await clearTerrain(db);
    await close();
  });

  it('is true west of the coast (the sea is on the right of the way) and false east of it', async () => {
    const result = await seaAtPoints(db, [
      { lon: 34.535, lat: 31.645 },
      { lon: 34.545, lat: 31.645 },
      { lon: 34.5552, lat: 31.641 },
    ]);
    expect(result).toEqual([true, false, false]);
  });

  it('is false far from any coast, such as a point inland', async () => {
    expect(await seaAtPoints(db, [{ lon: 35.3, lat: 31.9 }])).toEqual([false]);
  });

  it('answers nothing for no points', async () => {
    expect(await seaAtPoints(db, [])).toEqual([]);
  });

  it('answers null when no coastline is imported', async () => {
    await clearTerrain(db);
    expect(await seaAtPoints(db, [{ lon: 34.535, lat: 31.645 }])).toEqual([null]);
  });
});
