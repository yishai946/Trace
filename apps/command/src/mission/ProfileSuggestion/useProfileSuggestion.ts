import { MAX_SUGGESTION_TEXT_LENGTH } from '@trace/domain';
import type { ProfileSuggestion } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { useSuggestProfile } from '../missionQueries';

export const SUGGESTION_UNAVAILABLE = 'שירות ההצעות לא זמין כרגע. אפשר למלא את הפרופיל ידנית.';
export const SUGGESTION_REFUSED = 'לא ניתן להציע פרופיל עכשיו. אפשר למלא אותו ידנית.';
export const SUGGESTION_OFFLINE = 'אין חיבור לשרת. אפשר למלא את הפרופיל ידנית.';

/** Asking for a suggestion (UC-C22): the answer to show until it is adopted or ignored, and why it failed when it did. */
export function useProfileSuggestion(missionId: string) {
  const suggest = useSuggestProfile(missionId);
  const [suggestion, setSuggestion] = useState<ProfileSuggestion | null>(null);

  const request = (text: string) => {
    setSuggestion(null);
    suggest.mutate(text.slice(0, MAX_SUGGESTION_TEXT_LENGTH), { onSuccess: setSuggestion });
  };
  const dismiss = () => {
    setSuggestion(null);
    suggest.reset();
  };
  const failure = failureText(suggest.error);

  return { suggestion, pending: suggest.isPending, failure, request, dismiss };
}

function failureText(error: unknown): string | null {
  if (!error) return null;
  if (!(error instanceof ApiRequestError)) return SUGGESTION_UNAVAILABLE;
  if (error.code === 'NETWORK_ERROR') return SUGGESTION_OFFLINE;
  return error.code === 'SERVICE_UNAVAILABLE' ? SUGGESTION_UNAVAILABLE : SUGGESTION_REFUSED;
}
