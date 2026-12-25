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

/** Hebrew one-letter prefixes (and, the, in, like, to, from, that) a name can carry: "לנועם". */
const PREFIXES = '[והבכלמש]{0,2}';

/**
 * The text without the missing person's name: every whole word equal to a part of it (with a Hebrew prefix) is
 * replaced; words that merely contain a short part ("בנים" for "בן") stay. The name never leaves the system (#587).
 */
export function redactName(text: string, name: string | null): string {
  const parts = (name ?? '')
    .split(/[\s\-־'"]+/)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (parts.length === 0) return text;
  const word = new RegExp(`(?<![\\p{L}\\p{M}])${PREFIXES}(?:${parts.map(escape).join('|')})(?![\\p{L}\\p{M}])`, 'giu');
  return text.replaceAll(word, 'הנעדר');
}

const MIN_PHONE_DIGITS = 7;

/** Removes phone and ID numbers (seven digits or more, with separators) and e-mail addresses from the text. */
export function redactContacts(text: string): string {
  return text
    .replaceAll(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[הוסר]')
    .replaceAll(/\+?\d[\d\s\-().]{4,}\d/g, (match) =>
      match.replaceAll(/\D/g, '').length >= MIN_PHONE_DIGITS ? '[הוסר]' : match,
    );
}
