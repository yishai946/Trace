import { writeArrayBuffer } from 'geotiff';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { fileSource, withForestLoss } from './terrain.forestLoss';
import type { GridSource } from './terrain.grid';

const source = (pixel: number, at: (x: number, y: number) => number): GridSource => ({
  pixel,
  readWindow: async (x, y, width, height) =>
    Float32Array.from({ length: width * height }, (_, i) => at(x + (i % width), y + Math.floor(i / width))),
});

describe('withForestLoss', () => {
  // Trees everywhere but one column of grass; trees were lost in the mask pixel (1, 0): cover columns 3 to 5.
  const cover = source(1, (x) => (x === 4 ? 30 : 10));
  const lost = source(3, (x, y) => (x === 1 && y === 0 ? 1 : 0));

  it('turns lost trees into shrub and leaves everything else', async () => {
    const values = await withForestLoss(cover, lost).readWindow(2, 2, 5, 2);
    expect([...values]).toEqual([10, 20, 30, 20, 10, 10, 10, 30, 10, 10]);
  });
});

describe('fileSource', () => {
  let folder = '';
  afterAll(() => rm(folder, { recursive: true, force: true }));

  it('reads a window by the place of its pixels, with no data outside the file', async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'loss-'));
    const file = path.join(folder, 'mask.tif');
    // Two by two pixels of one degree, their top-left corner at 179°W, 89°N: grid pixel (1, 1).
    const tiff = await writeArrayBuffer(Uint8Array.from([1, 0, 0, 1]), {
      width: 2,
      height: 2,
      ModelPixelScale: [1, 1, 0],
      ModelTiepoint: [0, 0, 0, -179, 89, 0],
      GeographicTypeGeoKey: 4326,
    });
    await writeFile(file, Buffer.from(tiff));
    const values = await (await fileSource(file)).readWindow(0, 1, 3, 1);
    expect([...values]).toEqual([Number.NaN, 1, 0]);
  });
});
