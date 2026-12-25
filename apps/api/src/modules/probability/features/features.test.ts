import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../../db';
import { TEST_DATABASE_URL } from '../../../testing/testing.config';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from '../../terrain/fixtures';
import { cellFeaturesAtPoints, terrainFeatureWeights } from './index';

const { db, close } = createDb(TEST_DATABASE_URL);

const SEA = { lon: 34.535, lat: 31.645 };
const ON_TRACK = { lon: 34.555, lat: 31.644 };
const IN_POND = { lon: 34.5567, lat: 31.6425 };
const BY_THE_BUILDING = { lon: 34.5532, lat: 31.6452 };
const OPEN_DUNE = { lon: 34.548, lat: 31.652 };

describe('terrain feature weights', () => {
  beforeAll(async () => {
    await clearTerrain(db);
    await insertTerrainFixture(db, ASHKELON_DUNES);
  });
  afterAll(async () => {
    await clearTerrain(db);
    await close();
  });

  it('reads the distances and the sea of each point', async () => {
    const [sea, track] = await cellFeaturesAtPoints(db, [SEA, ON_TRACK]);
    expect(sea?.inSea).toBe(true);
    expect(track?.inSea).toBe(false);
    expect(track?.distances?.trail).toBeLessThan(1);
  });

  it('gives the sea and a pond 0, and a cell on a track the track multiplier of the category', async () => {
    const points = [SEA, IN_POND, ON_TRACK, BY_THE_BUILDING, OPEN_DUNE, OPEN_DUNE, OPEN_DUNE, OPEN_DUNE];
    const result = await terrainFeatureWeights(db, 'hiker', points, { climate: 'temperate' });
    expect(result.grounds).toEqual([
      'blocked',
      'blocked',
      'linear',
      'structure',
      'ground',
      'ground',
      'ground',
      'ground',
    ]);
    expect(result.cellWeights.slice(0, 2)).toEqual([0, 0]);
    // The book finds hikers on linear features (25%) far more than the 1 cell in 6 of the land would suggest.
    expect(result.cellWeights[2]).toBeGreaterThan(1);
    expect(result.cellWeights[2]).toBe(result.weights.classes.linear?.multiplier);
    expect(result.weights.cases).toBe(312);
  });

  it('weighs every cell 1 when the terrain was not loaded', async () => {
    await clearTerrain(db);
    const result = await terrainFeatureWeights(db, 'hiker', [SEA, ON_TRACK]);
    expect(result.grounds).toEqual(['unknown', 'unknown']);
    expect(result.cellWeights).toEqual([1, 1]);
    await insertTerrainFixture(db, ASHKELON_DUNES);
  });

  it('weighs land 1 and still blocks the sea for a category the book has no table for', async () => {
    const result = await terrainFeatureWeights(db, 'no-such-category', [SEA, ON_TRACK]);
    expect(result.cellWeights).toEqual([0, 1]);
    expect(result.weights.origin).toBeNull();
  });

  it('answers nothing for no points', async () => {
    const result = await terrainFeatureWeights(db, 'hiker', []);
    expect(result.cellWeights).toEqual([]);
  });
});
