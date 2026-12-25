import type { ProfileSuggestion } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { useSuggestProfile } from '../missionQueries';

export const SUGGESTION_UNAVAILABLE = 'שירות ההצעות לא זמין כרגע. אפשר למלא את הפרופיל ידנית.';
export const SUGGESTION_OFFLINE = 'אין חיבור לשרת. אפשר למלא את הפרופיל ידנית.';

/** Asking for a suggestion (UC-C22): the answer to show until it is adopted or ignored, and why it failed when it did. */
export function useProfileSuggestion(missionId: string) {
  const suggest = useSuggestProfile(missionId);
  const [suggestion, setSuggestion] = useState<ProfileSuggestion | null>(null);

  const request = (text: string) => {
    setSuggestion(null);
    suggest.mutate(text, { onSuccess: setSuggestion });
  };
  const dismiss = () => {
    setSuggestion(null);
    suggest.reset();
  };
  const failure =
    suggest.error instanceof ApiRequestError && suggest.error.code === 'NETWORK_ERROR'
      ? SUGGESTION_OFFLINE
      : suggest.error
        ? SUGGESTION_UNAVAILABLE
        : null;

  return { suggestion, pending: suggest.isPending, failure, request, dismiss };
}
