import { describe, expect, it, vi } from 'vitest';
import { createDecisionsChooser } from './areaNames.choose';

const answer = (answers: object) => vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answers }) });

describe('the Decisions chooser', () => {
  const candidates = [['סולם', 'לאורך כביש 65'], ['ליד נחל']];

  it('asks only about areas with a choice, and takes the likeliest name', async () => {
    const fetcher = answer({ area0: { probabilities: { c0: 0.2, c1: 0.8 } } });
    const choose = createDecisionsChooser({ apiKey: 'k', model: 'm', fetch: fetcher as unknown as typeof fetch });
    expect(await choose(candidates)).toEqual([1, 0]);
    const body = JSON.parse(fetcher.mock.calls[0]?.[1].body);
    expect(Object.keys(body.questions)).toEqual(['area0']);
    expect(body.questions.area0.criteria).toEqual({ c0: 'סולם', c1: 'לאורך כביש 65' });
  });

  it('keeps the first candidates when the service fails or answers something else', async () => {
    const warn = vi.fn();
    for (const fetcher of [
      vi.fn().mockRejectedValue(new Error('timeout')),
      vi.fn().mockResolvedValue({ ok: false, status: 429 }),
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }),
    ]) {
      const choose = createDecisionsChooser({ apiKey: 'k', model: 'm', warn, fetch: fetcher as typeof fetch });
      expect(await choose(candidates)).toEqual([0, 0]);
    }
    expect(warn).toHaveBeenCalledTimes(3);
  });
});
