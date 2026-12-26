import { ApiError, MissionParams, ProfileSuggestion, ProfileSuggestionBody } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { suggestProfile } from './profileSuggestion.service';

export const profileSuggestionRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  app.post(
    '/missions/:missionId/profile-suggestion',
    {
      schema: {
        tags: ['missions'],
        summary: "Suggest the missing person's profile from the case description (UC-C22)",
        description:
          'Reads the given text, or the mission description and additional information, and returns the most likely ' +
          'category, terrain type and mobility with probabilities. Changes no profile: the commander adopts values ' +
          'by saving the details, and the Timeline records that a suggestion was made. The missing person name is removed from the text and only the text and the age are ' +
          'sent to the outside service. 503 SERVICE_UNAVAILABLE when the service is not set up, is down or is slow. ' +
          'Only the mission commander, while the mission is active or paused.',
        params: MissionParams,
        body: ProfileSuggestionBody,
        response: {
          200: ProfileSuggestion,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
          503: ApiError,
        },
      },
      preHandler: missionAccess(deps.db, 'commander'),
    },
    (request) =>
      suggestProfile(deps, {
        missionId: request.params.missionId,
        actor: actorOf(request),
        text: request.body.text,
      }),
  );
};
