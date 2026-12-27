import { LPB_CATEGORIES } from '@trace/domain';
import { z } from 'zod';
import type { Env } from '../../../env';
import { ClassifierError, answersOnlyClassifier, type CategoryClassifier } from '../classifier';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/decisions';
const TIMEOUT_MS = 15_000;

export interface Decision2Options {
  apiKey: string;
  /** The Decisions API model, from the environment (`GEMINI_DECISION_MODEL`). */
  model: string;
  /** For tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

const INSTRUCTIONS =
  'A search-and-rescue commander describes a missing person and the circumstances (Hebrew). Choose the subject ' +
  'category of Koester\u2019s Lost Person Behavior that fits best. Information from family can be wrong. Pick ' +
  '"other" only when nothing fits.';

const CRITERIA = Object.fromEntries(LPB_CATEGORIES.map((category) => [category.id, category.nameEn]));

const Answer = z.object({
  answers: z.object({
    category: z.object({ type: z.literal('choice'), probabilities: z.record(z.string(), z.number()) }),
  }),
});

/** The request body of one choice question over the categories (Decisions API, `POST /v1beta/decisions`). */
export const decisionRequestBody = (model: string, text: string) => ({
  model,
  input: text,
  questions: { category: { type: 'choice', instructions: INSTRUCTIONS, criteria: CRITERIA } },
});

/** Decides the category with Gemini Decision 2: one call, a calibrated probability for each of the categories. */
export function createDecision2Classifier({
  apiKey,
  model,
  fetch: fetcher = fetch,
  timeoutMs = TIMEOUT_MS,
}: Decision2Options): CategoryClassifier {
  return {
    async classify({ text }) {
      let response: Response;
      try {
        response = await fetcher(ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(decisionRequestBody(model, text)),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        throw new ClassifierError('The classifier did not answer', { cause: error });
      }
      // The body can carry the key's project details; only the status is kept.
      if (!response.ok) throw new ClassifierError(`The classifier answered ${response.status}`);
      const answer = Answer.safeParse(await response.json().catch(() => null));
      if (!answer.success) throw new ClassifierError('The classifier sent an answer that is not a classification');
      return answer.data.answers.category.probabilities;
    },
  };
}

/** Decision 2 when the key is set; the answers-only stand-in for local runs when asked for (never in production). */
export function classifierFromEnv(
  env: Pick<Env, 'GEMINI_API_KEY' | 'GEMINI_DECISION_MODEL' | 'PROFILE_QUESTIONNAIRE_STAND_IN' | 'NODE_ENV'>,
) {
  if (env.GEMINI_API_KEY)
    return createDecision2Classifier({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_DECISION_MODEL });
  return env.PROFILE_QUESTIONNAIRE_STAND_IN && env.NODE_ENV !== 'production' ? answersOnlyClassifier : undefined;
}
