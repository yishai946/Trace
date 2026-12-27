import { groundReason } from '@trace/domain';
import {
  AdminProfileQuestionnaireBody,
  ApiError,
  GroundType,
  GroundTypeQuery,
  ProfileQuestionnaire,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { adminQuestionnaireStep } from '../profileQuestionnaire/profileQuestionnaire.service';
import type { ServiceDeps } from '../serviceDeps';
import { previewGround } from '../terrain/terrain.preview';

/** What an admin needs while opening a mission, before it exists: the ground of the last known point and the questionnaire (UC-C02). */
export const adminProfileRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  app.get(
    '/admin/ground-type',
    {
      schema: {
        tags: ['admin'],
        summary: 'The ground type of a point, worked out from the terrain around it (decision 127)',
        description:
          'Like the mission route, for a point with no mission yet. Where no terrain is stored it loads the tiles around ' +
          'the point (a few seconds at most): null if that is not done in time, or fails. The mission then reuses them.',
        querystring: GroundTypeQuery,
        response: { 200: GroundType, 400: ApiError, 401: ApiError, 403: ApiError },
      },
    },
    async (request) => {
      const { lng, lat } = request.query;
      const ground = await previewGround(deps.db, deps.terrainSources, [lng, lat], {
        log: (error) => request.log.warn({ err: error }, 'Terrain around a point not loaded'),
      });
      return { inferred: ground?.type ?? null, reason: ground ? groundReason(ground) : null };
    },
  );

  app.post(
    '/admin/profile-questionnaire',
    {
      schema: {
        tags: ['admin'],
        summary: 'One step of the profile questionnaire, before the mission exists (UC-C02, UC-C22)',
        description:
          'Like the mission route, from the answers and the age alone. Nothing but those reaches the classifier, and ' +
          'nothing is saved or recorded: the admin adopts the result by creating the mission with the profile. 503 ' +
          'SERVICE_UNAVAILABLE when the classifier is not set up, is down or is slow: the profile is then set by hand.',
        body: AdminProfileQuestionnaireBody,
        response: { 200: ProfileQuestionnaire, 400: ApiError, 401: ApiError, 403: ApiError, 503: ApiError },
      },
    },
    (request) => adminQuestionnaireStep(deps, request.body),
  );
};
