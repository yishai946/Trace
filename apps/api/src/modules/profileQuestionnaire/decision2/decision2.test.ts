import { describe, expect, it, vi } from 'vitest';
import { ClassifierError } from '../classifier';
import { classifierFromEnv, createDecision2Classifier, decisionRequestBody } from '.';

const answer = (probabilities: Record<string, number>) =>
  new Response(
    JSON.stringify({ answers: { category: { type: 'choice', choice: 'hiker', confidence: 0.9, probabilities } } }),
  );

describe('the Decision 2 classifier', () => {
  it('sends one choice question over the categories and the text, with the key in the header', async () => {
    const fetcher = vi.fn(async () => answer({ hiker: 0.9, runner: 0.1 }));
    const classifier = createDecision2Classifier({ apiKey: 'k', model: 'gemini-decision-2', fetch: fetcher });
    expect(await classifier.classify({ text: 'מטייל', answers: [] })).toEqual({ hiker: 0.9, runner: 0.1 });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/decisions');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
    const body = JSON.parse(String(init.body));
    expect(body).toEqual(decisionRequestBody('gemini-decision-2', 'מטייל'));
    expect(body.questions.category.type).toBe('choice');
    expect(Object.keys(body.questions.category.criteria)).toHaveLength(34);
  });
  it('fails with a classifier error on a refusal, a timeout and a strange answer', async () => {
    for (const fetcher of [
      async () => new Response('{}', { status: 429 }),
      async () => {
        throw new Error('timeout');
      },
      async () => new Response('{"answers":{}}'),
    ]) {
      const classifier = createDecision2Classifier({ apiKey: 'k', model: 'm', fetch: fetcher });
      await expect(classifier.classify({ text: 'x', answers: [] })).rejects.toBeInstanceOf(ClassifierError);
    }
  });
  it('is chosen from the environment, and the stand-in never in production', () => {
    const base = { GEMINI_DECISION_MODEL: 'm', PROFILE_QUESTIONNAIRE_STAND_IN: true } as const;
    expect(classifierFromEnv({ ...base, GEMINI_API_KEY: 'k', NODE_ENV: 'production' })).toBeDefined();
    expect(classifierFromEnv({ ...base, GEMINI_API_KEY: undefined, NODE_ENV: 'development' })).toBeDefined();
    expect(classifierFromEnv({ ...base, GEMINI_API_KEY: undefined, NODE_ENV: 'production' })).toBeUndefined();
  });
});
