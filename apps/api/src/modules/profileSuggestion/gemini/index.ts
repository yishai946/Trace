import { LPB_CATEGORIES, MOBILITY_LABELS, MOBILITY_LEVELS, TERRAIN_TYPES, TERRAIN_TYPE_LABELS } from '@trace/domain';
import { z } from 'zod';
import { RawSuggestion, SuggestionProviderError, type ProfileSuggestionProvider } from '../provider';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
/** A suggestion that takes longer than this is dropped: the commander fills the profile by hand meanwhile. */
const TIMEOUT_MS = 15_000;

export interface GeminiOptions {
  apiKey: string;
  /** The model name, from the environment (`GEMINI_MODEL`). */
  model: string;
  /** For tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

const optionList = (values: readonly string[]) => ({
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: { value: { type: 'STRING', enum: [...values] }, probability: { type: 'NUMBER' } },
    required: ['value', 'probability'],
  },
});

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lpbCategory: optionList(LPB_CATEGORIES.map((category) => category.id)),
    terrainType: optionList(TERRAIN_TYPES),
    mobility: optionList(MOBILITY_LEVELS),
  },
  required: ['lpbCategory', 'terrainType', 'mobility'],
};

const list = (title: string, entries: readonly (readonly [string, string])[]) =>
  `${title}:\n${entries.map(([id, label]) => `- ${id}: ${label}`).join('\n')}`;

const INSTRUCTIONS = [
  'You help a search-and-rescue commander classify a missing person from a short case description (Hebrew).',
  'For each field give up to three options with a probability from 0 to 1 that the options of one field sum to at most 1.',
  'Use only the ids listed. If the text says nothing about a field, return an empty list for it.',
  'Information from family can be wrong; give probabilities, not certainty. Do not invent facts.',
  list(
    'lpbCategory (the missing person subject category)',
    LPB_CATEGORIES.map((category) => [category.id, `${category.nameEn} / ${category.nameHe}`] as const),
  ),
  list(
    'terrainType (the ground of the search area)',
    TERRAIN_TYPES.map((id) => [id, TERRAIN_TYPE_LABELS[id]] as const),
  ),
  list(
    'mobility (how well the person can move)',
    MOBILITY_LEVELS.map((id) => [id, MOBILITY_LABELS[id]] as const),
  ),
].join('\n\n');

const Answer = z.object({
  candidates: z
    .array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }) }))
    .min(1),
});

/** The request body: the instructions, and the text with the age, with no name and no identifier of the mission. */
export function geminiRequestBody(text: string, age: number | null) {
  const input = age === null ? text : `גיל: ${age}\n${text}`;
  return {
    systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
    contents: [{ role: 'user', parts: [{ text: input }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, temperature: 0 },
  };
}

/** Classifies with Gemini's structured output: one call, a JSON answer in the shape of `RawSuggestion`. */
export function createGeminiProvider({
  apiKey,
  model,
  fetch: fetcher = fetch,
  timeoutMs = TIMEOUT_MS,
}: GeminiOptions): ProfileSuggestionProvider {
  return {
    async suggest({ text, age }) {
      let response: Response;
      try {
        response = await fetcher(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(geminiRequestBody(text, age)),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        throw new SuggestionProviderError('The suggestion service did not answer', { cause: error });
      }
      // The body can carry the key's project details; only the status is kept.
      if (!response.ok) throw new SuggestionProviderError(`The suggestion service answered ${response.status}`);
      const answer = Answer.safeParse(await response.json().catch(() => null));
      const json = answer.success ? answer.data.candidates[0]?.content.parts[0]?.text : undefined;
      if (!json) throw new SuggestionProviderError('The suggestion service sent no answer');
      try {
        return RawSuggestion.parse(JSON.parse(json));
      } catch (error) {
        throw new SuggestionProviderError('The suggestion service sent an answer that is not a suggestion', {
          cause: error,
        });
      }
    },
  };
}

/** Gemini when the key is set; without it the suggestion is off and the commander fills the profile by hand. */
export function suggestionProviderFromEnv(env: { GEMINI_API_KEY?: string; GEMINI_MODEL: string }) {
  return env.GEMINI_API_KEY ? createGeminiProvider({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }) : undefined;
}
