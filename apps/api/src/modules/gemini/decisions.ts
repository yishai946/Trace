/** The Gemini Decisions API: questions with fixed choices, answered with a probability for each choice. */
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/decisions';

export interface ChoiceQuestion {
  type: 'choice';
  instructions: string;
  /** What each choice id stands for. */
  criteria: Record<string, string>;
}

export interface DecisionsBody {
  model: string;
  input: string;
  questions: Record<string, ChoiceQuestion>;
}

/** One `POST /v1beta/decisions`. Throws when the service cannot be reached within the time. */
export function postDecisions(
  body: DecisionsBody,
  { apiKey, fetch: fetcher = fetch, timeoutMs }: { apiKey: string; fetch?: typeof fetch; timeoutMs: number },
): Promise<Response> {
  return fetcher(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
}
