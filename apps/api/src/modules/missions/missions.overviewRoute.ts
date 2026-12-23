import { ApiError, MissionOverviewList } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { commandersOnly } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { listMissionOverviews } from './missions.overview';

/** `GET /missions/overview`: what the commander's missions list shows beside each mission (wireframe Cd02). */
export const missionOverviewRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, { db }) => {
  app.get(
    '/missions/overview',
    {
      schema: {
        tags: ['missions'],
        summary: "The searcher count and Coverage of each of the commander's missions (wireframe Cd02)",
        response: { 200: MissionOverviewList, 401: ApiError, 403: ApiError },
      },
      preHandler: commandersOnly,
    },
    (request) => listMissionOverviews(db, actorOf(request)),
  );
};
