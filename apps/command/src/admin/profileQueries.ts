import type { QuestionnaireAnswer } from '@trace/domain';
import type { LngLat } from '@trace/geo';
import { GroundType, ProfileQuestionnaire } from '@trace/schemas';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api';

/**
 * The ground type of a point before there is a mission (decision 127): what the terrain stored around it says, or null
 * where none is loaded. Read again only when the point moves.
 */
export function useGroundAt(point: LngLat | null) {
  return useQuery({
    queryKey: ['admin', 'ground-type', point],
    enabled: point !== null,
    retry: false,
    queryFn: ({ signal }) => {
      const [lng = 0, lat = 0] = point ?? [];
      return apiRequest(`/admin/ground-type?lng=${lng}&lat=${lat}`, { schema: GroundType, signal });
    },
  });
}

/**
 * One step of the profile questionnaire before the mission exists (UC-C02): the answers and the age in, the likely
 * categories and the next question out. Nothing else is sent, and nothing is saved.
 */
export function useAdminQuestionnaireStep() {
  return useMutation({
    mutationFn: (body: { answers: QuestionnaireAnswer[]; age: number | null }) =>
      apiRequest('/admin/profile-questionnaire', { method: 'POST', body, schema: ProfileQuestionnaire }),
  });
}
