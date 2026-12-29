import { missingDataText, type SearcherFit } from '@trace/domain';

const LEVEL_TEXT = { good: 'מתאים', neutral: '', poor: 'פחות מתאים' } as const;

/** The reason in one phrase: the two heaviest rules. */
export const reasonsText = (fit: SearcherFit) => fit.reasons.slice(0, 2).join(' · ');

/** A recommendation in a phrase: how well it suits, why, and what the advice lacked. */
export function adviceText(fit: SearcherFit): string {
  const text = [LEVEL_TEXT[fit.level], reasonsText(fit)].filter(Boolean).join(': ');
  return [text, missingDataText(fit.missing)].filter(Boolean).join(' · ');
}
