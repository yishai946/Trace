import { z } from 'zod';
import type { Env } from '../../env';
import { postDecisions, type DecisionsBody } from '../gemini/decisions';

const TIMEOUT_MS = 4000;
/** How many questions one request carries. */
const QUESTIONS_PER_REQUEST = 100;

/** For each area, the index of the clearest of its candidate names; 0 (the first by rule) when it cannot tell. */
export type AreaNameChooser = (candidates: readonly (readonly string[])[]) => Promise<number[]>;

const INPUT =
  'Search areas of a search-and-rescue operation in Israel are named by a landmark. The names are in Hebrew. A name is ' +
  'spoken on the radio and read on a phone by volunteers who do not know the place.';

const INSTRUCTIONS =
  'Choose the name by which searchers will find this area most easily and least confuse it with another: a well known ' +
  'settlement, road or stream is better than a distance from a point. The choices are ordered by a first guess.';

const Answer = z.object({
  answers: z.record(z.string(), z.object({ probabilities: z.record(z.string(), z.number()) })),
});

export function areaNameRequestBody(model: string, areas: readonly [number, readonly string[]][]): DecisionsBody {
  return {
    model,
    input: INPUT,
    questions: Object.fromEntries(
      areas.map(([index, names]) => [
        `area${index}`,
        {
          type: 'choice' as const,
          instructions: INSTRUCTIONS,
          criteria: Object.fromEntries(names.map((name, i) => [`c${i}`, name])),
        },
      ]),
    ),
  };
}

/** The index of the likeliest of `count` choices; the first one of equals. */
function likeliest(count: number, probabilities: Record<string, number>): number {
  const scores = Array.from({ length: count }, (_, i) => probabilities[`c${i}`] ?? 0);
  return scores.indexOf(Math.max(...scores));
}

interface Options {
  apiKey: string;
  model: string;
  /** For tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Where a failure is noted (status only, never the body, which can carry the key's project). */
  warn?: (message: string) => void;
}

/** Chooses the names with one Decisions request. Only names made of map features are sent. Never throws. */
export function createDecisionsChooser({
  apiKey,
  model,
  fetch: fetcher,
  timeoutMs = TIMEOUT_MS,
  warn,
}: Options): AreaNameChooser {
  const ask = async (areas: [number, readonly string[]][], chosen: number[]) => {
    try {
      const response = await postDecisions(areaNameRequestBody(model, areas), { apiKey, fetch: fetcher, timeoutMs });
      if (!response.ok) return warn?.(`Area names: the Decisions API answered ${response.status}`);
      const body = Answer.safeParse(await response.json().catch(() => null));
      if (!body.success) return warn?.('Area names: the Decisions API sent an unreadable answer');
      for (const [index, names] of areas) {
        chosen[index] = likeliest(names.length, body.data.answers[`area${index}`]?.probabilities ?? {});
      }
    } catch {
      warn?.('Area names: the Decisions API did not answer');
    }
  };
  return async (candidates) => {
    const chosen = candidates.map(() => 0);
    const open = candidates.flatMap((names, i): [number, readonly string[]][] =>
      names.length > 1 ? [[i, names]] : [],
    );
    for (let from = 0; from < open.length; from += QUESTIONS_PER_REQUEST) {
      await ask(open.slice(from, from + QUESTIONS_PER_REQUEST), chosen);
    }
    return chosen;
  };
}

/** The Decisions API when the key is set; without it the first candidate names the area. */
export function chooserFromEnv(
  env: Pick<Env, 'GEMINI_API_KEY' | 'GEMINI_DECISION_MODEL'>,
  warn?: (message: string) => void,
): AreaNameChooser | undefined {
  return env.GEMINI_API_KEY
    ? createDecisionsChooser({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_DECISION_MODEL, warn })
    : undefined;
}
