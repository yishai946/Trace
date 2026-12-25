/** One suggested value of a profile field and how likely the service thinks it is (0 to 1). */
export interface SuggestionOption<T = string> {
  value: T;
  probability: number;
}

/**
 * The best option must reach this probability for the suggestion to show one value; below it the best three are shown
 * (UC-C22). The spec leaves the threshold TBD (#582); 0.6 is our choice, to be tuned.
 */
export const LOW_CONFIDENCE_BELOW = 0.6;

/** Shorter text has too little to go on, so nothing is sent (UC-C22). Our choice, as the spec gives no number. */
export const MIN_SUGGESTION_TEXT_LENGTH = 20;

/** The most text sent for a suggestion. */
export const MAX_SUGGESTION_TEXT_LENGTH = 4000;

export const hasEnoughText = (text: string): boolean => text.trim().length >= MIN_SUGGESTION_TEXT_LENGTH;

/** Options are sorted from the most to the least likely; no option at all counts as low confidence. */
export const isLowConfidence = (options: readonly SuggestionOption<unknown>[]): boolean =>
  (options[0]?.probability ?? 0) < LOW_CONFIDENCE_BELOW;

/** The option to show, or the best three while the confidence is low. */
export function optionsToShow<T>(options: readonly SuggestionOption<T>[]): SuggestionOption<T>[] {
  return options.slice(0, isLowConfidence(options) ? 3 : 1);
}

const escape = (text: string) => text.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`);

/**
 * The text without the missing person's name: every part of it (two letters or more) is replaced, wherever it stands,
 * so a Hebrew word that carries a prefix ("לנועם") is cleaned too. The name never leaves the system (decision in #587).
 */
export function redactName(text: string, name: string | null): string {
  const parts = (name ?? '').split(/[\s\-־'"]+/).filter((part) => part.length >= 2);
  if (parts.length === 0) return text;
  return text.replaceAll(new RegExp(parts.map(escape).join('|'), 'gi'), 'הנעדר');
}
