import { describe, expect, it, vi } from 'vitest';
import { SuggestionProviderError } from '../provider';
import { createGeminiProvider, geminiRequestBody } from '.';

const answer = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
const raw = { lpbCategory: [{ value: 'hiker', probability: 0.8 }], terrainType: [], mobility: [] };
const provider = (fetch: typeof globalThis.fetch, timeoutMs?: number) =>
  createGeminiProvider({ apiKey: 'secret-key', model: 'gemini-test', fetch, timeoutMs });

describe('the Gemini provider', () => {
  it('asks for structured output with the key in a header, and returns the answer', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(answer(JSON.stringify(raw)));
    expect(await provider(fetch).suggest({ text: 'מטייל בן שבעים', age: 70 })).toEqual(raw);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(String(url)).toContain('/models/gemini-test:generateContent');
    expect(String(url)).not.toContain('secret-key');
    expect(init?.headers).toMatchObject({ 'x-goog-api-key': 'secret-key' });
    const body: unknown = JSON.parse(String(init?.body));
    expect(body).toMatchObject({ generationConfig: { responseMimeType: 'application/json' } });
  });

  it('puts the age and the text in the prompt and nothing else', () => {
    const body = geminiRequestBody('מטייל בן שבעים', 70);
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'גיל: 70\nמטייל בן שבעים' }] }]);
    expect(geminiRequestBody('טקסט', null).contents[0]?.parts[0]?.text).toBe('טקסט');
  });

  it('fails clearly when the service refuses, sends nothing, sends junk or does not answer in time', async () => {
    const failing = async (fetch: typeof globalThis.fetch, timeoutMs?: number) =>
      provider(fetch, timeoutMs)
        .suggest({ text: 'טקסט', age: null })
        .catch((error: unknown) => error);
    const refused = await failing(async () => new Response('{"error":"key abc"}', { status: 403 }));
    expect(refused).toBeInstanceOf(SuggestionProviderError);
    expect(String((refused as Error).message)).not.toContain('abc');
    for (const text of ['not json', '{"lpbCategory":5}']) {
      expect(await failing(async () => answer(text))).toBeInstanceOf(SuggestionProviderError);
    }
    expect(await failing(async () => new Response('{}', { status: 200 }))).toBeInstanceOf(SuggestionProviderError);
    const slow = (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) =>
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
      );
    expect(await failing(slow as typeof globalThis.fetch, 20)).toBeInstanceOf(SuggestionProviderError);
  });
});
