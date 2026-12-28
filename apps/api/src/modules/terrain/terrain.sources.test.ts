import { afterEach, describe, expect, it, vi } from 'vitest';
import { copernicusDem, worldCover } from './terrain.sources';

const { fromUrl } = vi.hoisted(() => ({
  fromUrl: vi.fn(async (_url: string, _options?: { blockSize?: number; cacheSize?: number }) => ({
    readRasters: async () => [new Float32Array(1)],
  })),
}));
vi.mock('geotiff', () => ({ fromUrl }));

describe('the public raster sources', () => {
  afterEach(() => vi.unstubAllGlobals());
  const bucketAnswers = (status: number) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status })),
    );

  // Without a cache every window downloads the file's internal blocks again, which made a mission's load take minutes.
  it.each([
    ['elevation', copernicusDem],
    ['land cover', worldCover],
  ])('keeps the downloaded blocks of the %s files, and opens each file once', async (_name, source) => {
    fromUrl.mockClear();
    const grid = source({ keepBlocks: true });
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
    bucketAnswers(200);
    failOnce();
    const grid = copernicusDem();
    await expect(grid.readWindow(0, 0, 1, 1)).rejects.toThrow('network down');
    await expect(grid.readWindow(0, 0, 1, 1)).resolves.toHaveLength(1);
    expect(fromUrl).toHaveBeenCalledTimes(2);
  });

  // Open sea has no Copernicus file, and geotiff's error for the 404 does not say so.
  it('reads a file the bucket does not have as no data, and does not ask for it again', async () => {
    fromUrl.mockClear();
    fromUrl.mockRejectedValueOnce(new AggregateError([], 'Request failed'));
    bucketAnswers(404);
    const grid = copernicusDem();
    await expect(grid.readWindow(0, 0, 1, 1)).resolves.toEqual(new Float32Array([Number.NaN]));
    await grid.readWindow(0, 0, 1, 1);
    expect(fromUrl).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['answers 403, as for a file that is not there', () => bucketAnswers(403), true],
    [
      'cannot be asked',
      () =>
        vi.stubGlobal(
          'fetch',
          vi.fn(async () => Promise.reject(new Error('down'))),
        ),
      false,
    ],
  ])('when the bucket %s', async (_what, bucket, missing) => {
    fromUrl.mockClear();
    fromUrl.mockRejectedValueOnce(new Error('Request failed'));
    bucket();
    const read = copernicusDem().readWindow(0, 0, 1, 1);
    if (missing) await expect(read).resolves.toEqual(new Float32Array([Number.NaN]));
    else await expect(read).rejects.toThrow('Request failed');
  });

  it('keeps no blocks for a source that lives on', async () => {
    fromUrl.mockClear();
    await copernicusDem().readWindow(0, 0, 1, 1);
    expect(fromUrl.mock.calls[0]?.[1]).toBeUndefined();
  });
});
