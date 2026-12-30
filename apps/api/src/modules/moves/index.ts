import {
  ApiError,
  MissionParams,
  MoveOrderList,
  MoveParams,
  RequestMovesBody,
  RequestMovesResponse,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { cancelMove, listMoves, requestMoves } from './moves.service';

export const moveRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.post(
    '/missions/:missionId/moves',
    {
      schema: {
        tags: ['moves'],
        summary: 'Move searchers, or send them back to the rally point (UC-C09, decision 140)',
        description:
          'The mission commander only, all or none. A searcher without a polygon is assigned at once; an assigned ' +
          'one gets a critical message and moves when they confirm it (`pending`). 409 SEARCHER_OFFLINE ' +
          '(decision 86), SOS_ACTIVE, MISSION_ENDED or PARTICIPATION_ENDED; 404 POLYGON_NOT_FOUND.',
        params: MissionParams,
        body: RequestMovesBody,
        response: {
          200: RequestMovesResponse,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
        },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) =>
      requestMoves(deps, {
        missionId: request.params.missionId,
        commanderId: actorOf(request).userId,
        moves: request.body.moves,
      }),
  );

  app.get(
    '/missions/:missionId/moves',
    {
      schema: {
        tags: ['moves'],
        summary: 'The moves that wait for a searcher, or failed (decision 140)',
        params: MissionParams,
        response: { 200: MoveOrderList, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => listMoves(deps, request.params.missionId),
  );

  app.delete(
    '/missions/:missionId/moves/:moveId',
    {
      schema: {
        tags: ['moves'],
        summary: 'Take back a pending move, or clear a failed one (decision 140)',
        params: MoveParams,
        response: { 204: z.null(), 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request, reply) => {
      await cancelMove(deps, { ...request.params, commanderId: actorOf(request).userId });
      return reply.status(204).send(null);
    },
  );
};
