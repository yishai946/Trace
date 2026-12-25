import { z } from 'zod';

/** What the service reads: the description text without the name, and the age. Nothing else leaves the system. */
export interface SuggestionRequest {
  text: string;
  age: number | null;
}

const RawOptions = z.array(z.object({ value: z.string(), probability: z.number() })).default([]);

/** What a provider returns before the service checks it: values as strings, in any order. */
export const RawSuggestion = z.object({ lpbCategory: RawOptions, terrainType: RawOptions, mobility: RawOptions });
export type RawSuggestion = z.infer<typeof RawSuggestion>;

/** Classifies a case description into profile values. The Gemini one is the first; tests use a fake. */
export interface ProfileSuggestionProvider {
  suggest(request: SuggestionRequest): Promise<RawSuggestion>;
}

/** The provider is down, slow, refused the request or answered something that is not a suggestion. */
export class SuggestionProviderError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'SuggestionProviderError';
  }
}
