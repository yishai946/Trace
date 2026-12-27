import { ApiError, MissionParams, ProfileQuestionnaire, ProfileQuestionnaireBody } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { questionnaireStep } from './profileQuestionnaire.service';

export const profileQuestionnaireRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  app.post(
    '/missions/:missionId/profile-questionnaire',
    {
      schema: {
        tags: ['missions'],
        summary: "One step of the missing person's profile questionnaire (UC-C22)",
        description:
          'From the answers given so far (and the case description) returns the most likely categories, decided by the ' +
          'classifier, and the next question to ask, or null when the questionnaire is over. Keeps no state and saves ' +
          'no profile: the commander adopts the result by saving the details. The missing person name and contacts are ' +
          'removed from the text before it is sent. 503 SERVICE_UNAVAILABLE when the classifier is not set up, is down ' +
          'or is slow: the profile is then set by hand. Only the mission commander, while the mission is active or paused.',
        params: MissionParams,
        body: ProfileQuestionnaireBody,
        response: {
          200: ProfileQuestionnaire,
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
      questionnaireStep(deps, { missionId: request.params.missionId, actor: actorOf(request), body: request.body }),
  );
};
