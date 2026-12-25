import { ApiError, JoinedMission, JoinParams, JoinPreview } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { searchersOnly } from '../../auth/auth.access';
import { searcherOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { createJoinLimit } from './participants.joinLimit';
import { previewJoin } from './participants.read';
import { joinMission } from './participants.service';

/** Looking up and joining a mission by its code (UC-F02). Both count wrong codes against one limit. */
export const joinRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  const limit = createJoinLimit();

  app.get(
    '/join/:code',
    {
      schema: {
        tags: ['participants'],
        summary: 'Look up the mission of a join code before joining it (UC-F02)',
        description:
          'Searchers only. The code comes from the QR, the join link or is typed by hand (decision 6). 429 ' +
          'TOO_MANY_JOIN_ATTEMPTS after 30 wrong codes in a minute, with Retry-After.',
        params: JoinParams,
        response: { 200: JoinPreview, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 429: ApiError },
      },
      preHandler: searchersOnly,
    },
    (request, reply) => limit(searcherOf(request).searcherId, reply, () => previewJoin(db, request.params.code)),
  );

  app.post(
    '/join/:code',
    {
      schema: {
        tags: ['participants'],
        summary: 'Join the mission of a join code as an available searcher (UC-F02)',
        description:
          'Searchers only. 201 when the searcher became available now: a new participation, or one that had ended ' +
          '(it keeps its callsign). 200 with the unchanged participation when the searcher already takes part ' +
          '(decision 69). 409 MISSION_NOT_ACTIVE for anyone else when the mission is paused or ended (decision 82); ' +
          '409 MISSION_FULL when every callsign is taken. 429 TOO_MANY_JOIN_ATTEMPTS as on the look-up.',
        params: JoinParams,
        response: {
          200: JoinedMission,
          201: JoinedMission,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
          429: ApiError,
        },
      },
      preHandler: searchersOnly,
    },
    async (request, reply) => {
      const { searcherId } = searcherOf(request);
      const { joined, mission, participation } = await limit(searcherId, reply, () =>
        joinMission(deps, searcherId, request.params.code),
      );
      return reply.status(joined ? 201 : 200).send({ mission, participation });
    },
  );
};
