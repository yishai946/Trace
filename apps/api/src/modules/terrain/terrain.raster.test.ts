import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { rasterFromWkb, rasterToHexWkb, sampleRaster, type PixelType } from './terrain.raster';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(() => close());

function tile(pixelType: PixelType, values: number[], nodata: number) {
  return { pixelType, values, width: 3, height: 2, west: 35, north: 32, pixelX: 0.001, pixelY: 0.002, nodata };
}

async function read(hex: string, lng: number, lat: number) {
  const rows = await db.execute<{ value: number | null; width: number; srid: number }>(sql`
    SELECT ST_Value(r, 1, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)) AS value, ST_Width(r) AS width, ST_SRID(r) AS srid
    FROM (SELECT ${hex}::raster AS r) t`);
  return rows[0];
}

describe('rasterToHexWkb', () => {
  it.each<[PixelType, number[], number]>([
    ['16BSI', [100, 200, 300, -5, 0, 1000], -32768],
    ['8BUI', [1, 2, 3, 4, 5, 6], 0],
    ['32BF', [1.5, 2.5, 3.5, 4.5, 5.5, 6.5], -9999],
  ])('PostGIS reads back every %s pixel at its place', async (type, values, nodata) => {
    const hex = rasterToHexWkb(tile(type, values, nodata));
    // Pixel centers: x = 35 + (col + 0.5) * 0.001, y = 32 - (row + 0.5) * 0.002.
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const got = await read(hex, 35 + (col + 0.5) * 0.001, 32 - (row + 0.5) * 0.002);
        expect(got?.value).toBeCloseTo(values[row * 3 + col] ?? Number.NaN, 5);
      }
    }
    expect(await read(hex, 35.0005, 31.999)).toMatchObject({ width: 3, srid: 4326 });
  });

  it('stores NaN as the nodata value, which PostGIS reads as NULL', async () => {
    const hex = rasterToHexWkb(tile('16BSI', [Number.NaN, 2, 3, 4, 5, 6], -32768));
    expect((await read(hex, 35.0005, 31.999))?.value).toBeNull();
  });
});

describe('rasterFromWkb', () => {
  it.each<[PixelType, number]>([
    ['16BSI', -32768],
    ['8BUI', 0],
    ['32BF', -9999],
  ])('reads what PostGIS returns for a stored %s raster', async (type, nodata) => {
    const values = [1, 2, 3, 4, 5, 6];
    const hex = rasterToHexWkb(tile(type, values, nodata));
    const rows = await db.execute<{ wkb: Buffer }>(sql`SELECT ST_AsBinary(${hex}::raster) AS wkb`);
    const read = rasterFromWkb(rows[0]?.wkb ?? new Uint8Array());
    expect(read).toMatchObject({
      pixelType: type,
      width: 3,
      height: 2,
      west: 35,
      north: 32,
      pixelX: 0.001,
      pixelY: 0.002,
      nodata,
    });
    expect([...read.values]).toEqual(values);
  });
});

describe('sampleRaster', () => {
  const raster = rasterFromWkb(
    Buffer.from(rasterToHexWkb(tile('16BSI', [10, 20, 30, 40, Number.NaN, 60], -32768)), 'hex'),
  );

  it('takes the pixel that holds the point', () => {
    expect(sampleRaster(raster, 35.0005, 31.999)).toBe(10);
    expect(sampleRaster(raster, 35.0025, 31.997)).toBe(60);
  });

  it('is null outside the tile and on a no data pixel', () => {
    expect(sampleRaster(raster, 34.9, 31.999)).toBeNull();
    expect(sampleRaster(raster, 35.0005, 32.001)).toBeNull();
    expect(sampleRaster(raster, 35.0015, 31.997)).toBeNull();
  });
});
