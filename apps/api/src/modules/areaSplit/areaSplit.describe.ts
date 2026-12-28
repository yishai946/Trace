import { z } from 'zod';
import type { Env } from '../../env';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 8000;

/** What the model is told about an area: numbers only, never the missing person or anyone's contact details. */
export interface AreaFacts {
  priority: number;
  squareKm: number;
  poa: number;
  minutes: number;
  bearingDegrees: number;
  distanceMeters: number;
  steepShare: number;
  unmappedShare: number;
}

export interface AreaWording {
  priority: number;
  title: string;
  reason: string;
}

/** Words a name and a reason for each area. Never throws: when it cannot, it answers nothing and the numbers stay. */
export type AreaDescriber = (areas: readonly AreaFacts[]) => Promise<AreaWording[]>;

const Wording = z.array(
  z.object({
    priority: z.number().int(),
    title: z.string().trim().min(1).max(60),
    reason: z.string().trim().min(1).max(200),
  }),
);

const INSTRUCTIONS =
  'You help a search-and-rescue commander in Israel. For each proposed search area write, in Hebrew, a short name ' +
  '(up to 4 words, by direction and distance from the last known point, e.g. "מזרח, 1.2 ק״מ") and one short sentence ' +
  'saying why it is worth searching in this order (probability, size, time, slope). Use only the numbers given. ' +
  'Where unmappedShare is above 0 there is no terrain data for part of the area: say nothing about its slope or ground. ' +
  'Answer as JSON: a list of {priority, title, reason}, one for each area.';

interface Options {
  apiKey: string;
  model: string;
  /** For tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Where a failure is noted (status only, never the body, which can carry the key's project), since the areas then keep only their numbers. */
  warn?: (message: string) => void;
}

/** Words the areas with Gemini in one call. Nothing is kept, and a slow or failing service leaves the areas as they are. */
export function createGeminiDescriber({
  apiKey,
  model,
  fetch: fetcher = fetch,
  timeoutMs = TIMEOUT_MS,
  warn,
}: Options): AreaDescriber {
  return async (areas) => {
    if (areas.length === 0) return [];
    try {
      const response = await fetcher(`${ENDPOINT}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
          contents: [{ role: 'user', parts: [{ text: JSON.stringify(areas) }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        warn?.(`Area wording: Gemini answered ${response.status}`);
        return [];
      }
      const body: unknown = await response.json().catch(() => null);
      const text = z
        .object({
          candidates: z
            .array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })) }) }))
            .min(1),
        })
        .safeParse(body);
      const raw = text.success ? text.data.candidates[0]?.content.parts[0]?.text : undefined;
      const wording = Wording.safeParse(raw ? JSON.parse(raw) : null);
      return wording.success ? wording.data : [];
    } catch {
      warn?.('Area wording: Gemini did not answer or sent something unreadable');
      return [];
    }
  };
}

/** Gemini when the key is set; without it the areas keep their numbers only. */
export function describerFromEnv(
  env: Pick<Env, 'GEMINI_API_KEY' | 'GEMINI_TEXT_MODEL'>,
  warn?: (message: string) => void,
): AreaDescriber | undefined {
  return env.GEMINI_API_KEY
    ? createGeminiDescriber({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_TEXT_MODEL, warn })
    : undefined;
}
