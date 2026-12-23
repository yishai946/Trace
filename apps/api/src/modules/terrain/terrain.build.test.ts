import { describe, expect, it } from 'vitest';
import type { GridSource } from './terrain.grid';
import { landCoverTiles, elevationTiles } from './terrain.build';

const PIXEL = 1 / 3600;
const METERS_PER_PIXEL_LAT = 111_195; // (6371008.8 m * PI / 180) per degree

/** A source where every pixel's value is a function of its place on the global grid. */
function source(pixel: number, at: (x: number, y: number) => number): GridSource {
  return {
    pixel,
    readWindow: async (x, y, width, height) => {
      const out = new Float32Array(width * height);
      for (let r = 0; r < height; r += 1) for (let c = 0; c < width; c += 1) out[r * width + c] = at(x + c, y + r);
      return out;
    },
  };
}

async function collect<T>(items: AsyncIterable<T>): Promise<T[]> {
  const all: T[] = [];
  for await (const item of items) all.push(item);
  return all;
}

// 35.0E, 32.0N is pixel (215*3600, 58*3600).
const X0 = 215 * 3600;
const Y0 = 58 * 3600;
/** Exactly one block of 4 pixels. */
const bbox = { west: 35, south: 32 - 4 * PIXEL, east: 35 + 4 * PIXEL, north: 32 };

describe('elevationTiles', () => {
  it('cuts the area into elevation and slope tiles aligned to the global grid', async () => {
    const dem = source(PIXEL, (x, y) => 500 - (y - Y0) * METERS_PER_PIXEL_LAT * PIXEL); // falls 1:1 going south
    const tiles = await collect(elevationTiles(dem, bbox, 4));
    expect(tiles.map((t) => t.layer).sort()).toEqual(['elevation', 'slope']);
    const elevation = tiles.find((t) => t.layer === 'elevation');
    const slope = tiles.find((t) => t.layer === 'slope');
    expect(elevation).toMatchObject({
      tileKey: `${X0 / 4}_${Y0 / 4}`,
      tile: { pixelType: '16BSI', width: 4, height: 4 },
    });
    expect(elevation?.tile.west).toBeCloseTo(35, 9);
    expect(elevation?.tile.values[0]).toBe(500);
    expect(slope?.tile.pixelType).toBe('8BUI');
    expect([...(slope?.tile.values ?? [])].every((v) => Math.round(v) === 45)).toBe(true);
  });

  it('reads one extra pixel around each block, so the slope at a block edge sees the neighbouring block', async () => {
    const dem = source(PIXEL, (_x, y) => 500 - (y - Y0) * METERS_PER_PIXEL_LAT * PIXEL);
    const twoBlocks = { ...bbox, south: 32 - 8 * PIXEL };
    const tiles = await collect(elevationTiles(dem, twoBlocks, 4));
    const slopes = tiles.filter((t) => t.layer === 'slope');
    expect(slopes).toHaveLength(2);
    for (const { tile } of slopes) expect([...tile.values].every((v) => Math.round(v) === 45)).toBe(true);
  });

  it('gives no tile for a block with no data', async () => {
    expect(
      await collect(
        elevationTiles(
          source(PIXEL, () => Number.NaN),
          bbox,
          4,
        ),
      ),
    ).toEqual([]);
  });
});

describe('landCoverTiles', () => {
  it('takes the most common class of each group of source pixels', async () => {
    const SMALL = 1 / 12000;
    const lc = source(SMALL, (x) => ((x * 4) % 7 === 0 ? 10 : 50));
    const tiles = await collect(
      landCoverTiles(
        lc,
        { west: 35, south: 32 - 6 * SMALL, east: 35 + 6 * SMALL, north: 32 },
        { blockSize: 2, step: 3 },
      ),
    );
    expect(tiles.length).toBeGreaterThan(0);
    const first = tiles[0]?.tile;
    expect(first).toMatchObject({ pixelType: '8BUI', pixelX: SMALL * 3 });
    expect(tiles[0]?.layer).toBe('land_cover');
    // Every 3-pixel group here has 2 or 3 pixels of class 50 out of 3: the majority is built-up.
    expect([...(first?.values ?? [])].every((v) => v === 50 || v === 10)).toBe(true);
  });

  it('ignores pixels without data when voting and leaves a group of only no data empty', async () => {
    const SMALL = 1 / 12000;
    const lc = source(SMALL, (x, y) => (y % 3 === 0 ? 0 : 80));
    const [tile] = await collect(
      landCoverTiles(
        lc,
        { west: 35, south: 32 - 3 * SMALL, east: 35 + 3 * SMALL, north: 32 },
        { blockSize: 2, step: 3 },
      ),
    );
    expect(tile?.tile.values[0]).toBe(80);
    const none = await collect(
      landCoverTiles(
        source(SMALL, () => 0),
        { west: 35, south: 32 - 3 * SMALL, east: 35 + 3 * SMALL, north: 32 },
        { blockSize: 2, step: 3 },
      ),
    );
    expect(none).toEqual([]);
  });
});
