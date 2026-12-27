import { ProfileQuestionnaire, type ProfileQuestionnaireBody } from '@trace/schemas';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '../../api';

/**
 * One step of the profile questionnaire (UC-C22): the answers so far in, the likely categories and the next question
 * out. It saves nothing; the commander adopts the result by saving the details.
 */
export function useProfileQuestionnaire(missionId: string) {
  return useMutation({
    mutationFn: (body: ProfileQuestionnaireBody) =>
      apiRequest(`/missions/${missionId}/profile-questionnaire`, {
        method: 'POST',
        body,
        schema: ProfileQuestionnaire,
      }),
  });
}
