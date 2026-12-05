import { ApiError, MarkSeenBody, MissionParams, SeenIds, SeenKindQuery } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { commandersOnly, missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { Db } from '../../db';
import { acknowledgedSos, markSeen, seenInMission } from './seen.service';

export const seenRoutes: FastifyPluginAsyncZod<{ db: Db }> = async (app, { db }) => {
  app.get(
    '/missions/:missionId/seen',
    {
      schema: {
        tags: ['seen'],
        summary: 'Ids the commander saw in the mission (UC-C14)',
        description:
          'The reports and sightings the signed-in commander marked as seen, so a new browser does not show them as new. ' +
          '`kind` is `seen` unless given. Returns 403 FORBIDDEN for a searcher, 404 NOT_FOUND for another commander’s mission.',
        params: MissionParams,
        querystring: SeenKindQuery,
        response: { 200: SeenIds, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: [commandersOnly, missionAccess(db, 'commander')],
    },
    (request) =>
      seenInMission(db, {
        userId: actorOf(request).userId,
        missionId: request.params.missionId,
        kind: request.query.kind,
      }),
  );

  app.post(
    '/missions/:missionId/seen',
    {
      schema: {
        tags: ['seen'],
        summary: 'Mark reports, sightings or SOS as seen or acknowledged (UC-C14)',
        description:
          'Kept per commander. Ids already marked are ignored. Acknowledging an SOS does not close it and does not change ' +
          'what other commanders see. Returns 400 VALIDATION_ERROR, 403 FORBIDDEN for a searcher, 404 NOT_FOUND.',
        params: MissionParams,
        body: MarkSeenBody,
        response: { 204: z.null(), 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: [commandersOnly, missionAccess(db, 'commander')],
    },
    async (request, reply) => {
      await markSeen(db, { userId: actorOf(request).userId, missionId: request.params.missionId, ...request.body });
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/me/sos-acks',
    {
      schema: {
        tags: ['seen'],
        summary: 'SOS the commander acknowledged, in all their missions (UC-C14)',
        response: { 200: SeenIds, 401: ApiError, 403: ApiError },
      },
      preHandler: commandersOnly,
    },
    (request) => acknowledgedSos(db, actorOf(request).userId),
  );
};
