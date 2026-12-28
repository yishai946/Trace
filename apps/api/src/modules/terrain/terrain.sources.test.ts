import { describe, expect, it, vi } from 'vitest';
import { copernicusDem, worldCover } from './terrain.sources';

const { fromUrl } = vi.hoisted(() => ({
  fromUrl: vi.fn(async (_url: string, _options?: { blockSize?: number; cacheSize?: number }) => ({
    readRasters: async () => [new Float32Array(1)],
  })),
}));
vi.mock('geotiff', () => ({ fromUrl }));

describe('the public raster sources', () => {
  // Without a cache every window downloads the file's internal blocks again, which made a mission's load take minutes.
  it.each([
    ['elevation', copernicusDem],
    ['land cover', worldCover],
  ])('keeps the downloaded blocks of the %s files, and opens each file once', async (_name, source) => {
    fromUrl.mockClear();
    const grid = source();
    await grid.readWindow(0, 0, 1, 1);
    await grid.readWindow(1, 0, 1, 1);
    expect(fromUrl).toHaveBeenCalledTimes(1);
    expect(fromUrl.mock.calls[0]?.[1]?.blockSize).toBeGreaterThan(0);
    expect(fromUrl.mock.calls[0]?.[1]?.cacheSize).toBeGreaterThan(0);
  });

  it.each([
    ['open', () => fromUrl.mockRejectedValueOnce(new Error('network down'))],
    [
      'read',
      () => fromUrl.mockResolvedValueOnce({ readRasters: async () => Promise.reject(new Error('network down')) }),
    ],
  ])('opens a file again after it failed to %s', async (_what, failOnce) => {
    fromUrl.mockClear();
    failOnce();
    const grid = copernicusDem();
    await expect(grid.readWindow(0, 0, 1, 1)).rejects.toThrow('network down');
    await expect(grid.readWindow(0, 0, 1, 1)).resolves.toHaveLength(1);
    expect(fromUrl).toHaveBeenCalledTimes(2);
  });
});
