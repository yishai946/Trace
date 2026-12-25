import { ProfileSuggestion } from '@trace/schemas';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '../../api';

/** Asks for a suggested profile from a text (UC-C22). It saves nothing; the commander adopts values by saving the details. */
export function useSuggestProfile(missionId: string) {
  return useMutation({
    mutationFn: (text: string) =>
      apiRequest(`/missions/${missionId}/profile-suggestion`, {
        method: 'POST',
        body: { text },
        schema: ProfileSuggestion,
      }),
  });
}
