import { describe, expect, it, vi } from 'vitest';
import { createGeminiDescriber, type AreaFacts } from './areaSplit.describe';
import { withWording } from './areaSplit.wording';

const facts: AreaFacts = {
  priority: 1,
  squareKm: 2,
  poa: 0.2,
  minutes: 120,
  bearingDegrees: 90,
  distanceMeters: 1200,
  steepShare: 0,
  unmappedShare: 0,
};

const answer = (text: string) => ({
  ok: true,
  json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
});

const describerWith = (fetcher: unknown) =>
  createGeminiDescriber({ apiKey: 'k', model: 'm', fetch: fetcher as typeof fetch });

describe('the Gemini describer', () => {
  it('words each area and sends the numbers only', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(answer('[{"priority":1,"title":"מזרח, 1.2 ק״מ","reason":"הכי הרבה הסתברות לגודל"}]'));
    const words = await describerWith(fetcher)([facts]);
    expect(words).toEqual([{ priority: 1, title: 'מזרח, 1.2 ק״מ', reason: 'הכי הרבה הסתברות לגודל' }]);
    const body = JSON.parse(fetcher.mock.calls[0]?.[1].body);
    expect(body.contents[0].parts[0].text).toBe(JSON.stringify([facts]));
    expect(fetcher.mock.calls[0]?.[1].headers['x-goog-api-key']).toBe('k');
  });

  it('answers nothing when the service fails, is slow, or sends something else', async () => {
    const warn = vi.fn();
    const failing = createGeminiDescriber({
      apiKey: 'k',
      model: 'm',
      warn,
      fetch: vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }) as unknown as typeof fetch,
    });
    expect(await failing([facts])).toEqual([]);
    expect(warn).toHaveBeenCalledWith('Area wording: Gemini answered 404');
    expect(await describerWith(vi.fn().mockRejectedValue(new Error('timeout')))([facts])).toEqual([]);
    expect(await describerWith(vi.fn().mockResolvedValue(answer('not json')))([facts])).toEqual([]);
    expect(await describerWith(vi.fn().mockResolvedValue(answer('[{"priority":1}]')))([facts])).toEqual([]);
  });
});

describe('withWording', () => {
  const area = {
    ...facts,
    polygon: { type: 'Polygon' as const, coordinates: [] },
    oversized: false,
  };
  const proposal = {
    status: 'ready' as const,
    areas: [area],
    leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 },
  };

  it('puts the words on the area they are for, and leaves the rest as they are', async () => {
    const done = await withWording(proposal, async () => [{ priority: 1, title: 'שם', reason: 'סיבה' }]);
    expect(done.areas[0]).toMatchObject({ title: 'שם', reason: 'סיבה' });
    const none = await withWording(proposal, async () => []);
    expect(none.areas[0]?.title).toBeUndefined();
  });
});
