import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchOsmFeatures, overpassQuery } from './terrain.overpass';
import { osmChunksOf } from './terrain.chunks';

const box = { west: 35, south: 31, east: 35.1, north: 31.1 };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('overpassQuery', () => {
  it('asks for every layer inside the box in the south, west, north, east order Overpass expects', () => {
    const query = overpassQuery(box);
    expect(query).toContain('way["highway"](31,35,31.1,35.1);');
    expect(query).toContain('way["building"](31,35,31.1,35.1);');
    expect(query).toContain('relation["type"="multipolygon"]["building"](31,35,31.1,35.1);');
    expect(query).toContain('out geom;');
  });
});

describe('fetchOsmFeatures', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const line = {
    type: 'way',
    id: 1,
    tags: { highway: 'service' },
    geometry: [
      { lon: 35, lat: 31 },
      { lon: 35.1, lat: 31.1 },
    ],
  };

  it('tries the next server when one is down or answers with a remark that it ran out of time', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer({}, 504))
      .mockResolvedValueOnce(answer({ elements: [], remark: 'runtime error: Query timed out' }))
      .mockResolvedValueOnce(answer({ elements: [line] }));
    const found = await fetchOsmFeatures(box, {
      fetch: fetcher,
      endpoints: ['https://a.test/i', 'https://b.test/i', 'https://c.test/i'],
    });
    expect(found).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('throws, naming every server, when all fail, so the job is tried again', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('connect ETIMEDOUT'));
    await expect(
      fetchOsmFeatures(box, { fetch: fetcher, endpoints: ['https://a.test/i', 'https://b.test/i'], retryDelaysMs: [] }),
    ).rejects.toThrow(/a\.test: connect ETIMEDOUT; b\.test/);
  });

  it('asks every server again when all turned it away', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer({}, 504))
      .mockResolvedValueOnce(answer({}, 429))
      .mockResolvedValueOnce(answer({ elements: [line] }));
    const found = await fetchOsmFeatures(box, {
      fetch: fetcher,
      endpoints: ['https://a.test/i', 'https://b.test/i'],
      retryDelaysMs: [1],
    });
    expect(found).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('does not ask again after a round that hung', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 90_000);
      throw new Error('The operation was aborted');
    });
    await expect(
      fetchOsmFeatures(box, { fetch: fetcher, endpoints: ['https://a.test/i'], retryDelaysMs: [1] }),
    ).rejects.toThrow('Overpass failed');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('gives up after the last round, with the reasons of that round', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(answer({}, 504)).mockResolvedValueOnce(answer({}, 429));
    await expect(
      fetchOsmFeatures(box, { fetch: fetcher, endpoints: ['https://a.test/i'], retryDelaysMs: [1] }),
    ).rejects.toThrow('a.test: HTTP 429');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('says why the connection failed, not only that it did', async () => {
    const cause = Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' });
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed', { cause }));
    await expect(
      fetchOsmFeatures(box, { fetch: fetcher, endpoints: ['https://a.test/i'], retryDelaysMs: [] }),
    ).rejects.toThrow('a.test: fetch failed (ECONNRESET)');
  });
});

describe('osmChunksOf', () => {
  it('gives each 0.1 degree block the box touches, once', () => {
    const chunks = osmChunksOf({ west: 35.05, south: 31.0, east: 35.25, north: 31.05 });
    expect(chunks.map((c) => c.key)).toEqual(['350_310', '351_310', '352_310']);
    expect(chunks[0]?.box).toMatchObject({ west: 35, east: 35.1 });
  });
});
