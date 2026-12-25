import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../../db';
import { terrainTiles } from '../../../db/schema';
import { TEST_DATABASE_URL } from '../../../testing/testing.config';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from '../../terrain/fixtures';
import { bbox, pixelCenter, sources } from '../../terrain/rasterFixtures';
import { importTerrain } from '../../terrain/terrain.import';
import { cellFeaturesAtPoints, terrainFeatureWeights } from './index';

const { db, close } = createDb(TEST_DATABASE_URL);

const point = ([lon, lat]: [number, number]) => ({ lon, lat });
/** The fixture rises 2 m per 30 m pixel to the east, with trees in the west half and built-up land in the east half. */
const TREES = point(pixelCenter(10, 10));
const BUILT = point(pixelCenter(100, 10));
const PIT_EDGE = point(pixelCenter(63, 64));
const OUTSIDE = { lon: 34.0, lat: 31.0 };

describe('slope and land cover of cells', () => {
  beforeAll(async () => {
    await db.delete(terrainTiles);
    await importTerrain(db, sources, { bbox, blockSize: 128, step: 3 });
  });
  afterAll(async () => {
    await db.delete(terrainTiles);
    await close();
  });

  it('reads the cover and the slope at the middle of each point', async () => {
    const [trees, built, outside] = await cellFeaturesAtPoints(db, [TREES, BUILT, OUTSIDE]);
    expect(trees?.landCover).toBe('tree');
    expect(built?.landCover).toBe('built');
    expect(trees?.slope?.meanDeg).toBeGreaterThan(0);
    expect(trees?.slope?.meanDeg).toBeLessThan(10);
    expect(outside?.landCover).toBeNull();
    expect(outside?.slope).toBeNull();
  });

  it('takes a cell with a radius as the mean and the maximum over its middle and six points around it', async () => {
    const [middle] = await cellFeaturesAtPoints(db, [PIT_EDGE]);
    const [cell] = await cellFeaturesAtPoints(db, [PIT_EDGE], { cellRadiusMeters: 40 });
    expect(cell?.slope?.maxDeg).toBeGreaterThanOrEqual(middle?.slope?.maxDeg ?? 0);
    expect(cell?.slope?.meanDeg).toBeLessThanOrEqual(cell?.slope?.maxDeg ?? 0);
  });

  it('weighs a cell with trees by the category share of woods, and steep ground down', async () => {
    const flatTrees = [TREES, TREES, TREES, BUILT];
    const result = await terrainFeatureWeights(db, 'child-1-3', flatTrees, { climate: 'temperate' });
    expect(result.layers).toEqual({ slope: true, landCover: true });
    expect(result.grounds).toEqual(['woods', 'woods', 'woods', 'structure']);
    expect(result.cellWeights[0]).toBeCloseTo(result.weights.classes.woods?.multiplier ?? 0, 6);
    const steep = await terrainFeatureWeights(db, 'hiker', [PIT_EDGE], { cellRadiusMeters: 40 });
    expect(steep.slopeWeights[0]).toBeLessThan(1);
    const ground = steep.grounds[0] ?? 'unknown';
    expect(steep.cellWeights[0]).toBeCloseTo(
      (steep.weights.classes[ground]?.multiplier ?? 1) * (steep.slopeWeights[0] ?? 1),
      6,
    );
  });

  it('leaves a cell outside the imported rasters out of the shares of those inside, where the area crosses the edge', async () => {
    await insertTerrainFixture(db, ASHKELON_DUNES);
    const open = { lon: 34.548, lat: 31.652 };
    const edge = await terrainFeatureWeights(db, 'child-1-3', [TREES, TREES, BUILT, open], { climate: 'temperate' });
    await clearTerrain(db);
    expect(edge.grounds).toEqual(['woods', 'woods', 'structure', 'unknown']);
    expect(edge.cellWeights[3]).toBe(1);
    expect(edge.weights.classes.woods?.localShare).toBeCloseTo(2 / 3, 6);
  });

  it('weighs 1 and says the layers are missing where the rasters are not loaded', async () => {
    const result = await terrainFeatureWeights(db, 'hiker', [OUTSIDE, OUTSIDE]);
    expect(result.layers).toEqual({ slope: false, landCover: false });
    expect(result.slopeWeights).toEqual([1, 1]);
    expect(result.cellWeights).toEqual([1, 1]);
  });
});
