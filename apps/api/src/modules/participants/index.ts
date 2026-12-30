import { ApiError, BatteryBody, GpsStatusBody, MissionParams, OwnParticipation, ParticipantList } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { missionAccess, searchersOnly } from '../../auth/auth.access';
import { searcherOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { getOwnParticipation, listParticipants } from './participants.read';
import { joinRoutes } from './participants.joinRoutes';
import { searchRoutes } from './participants.searchRoutes';
import { commanderRoutes } from './participants.commanderRoutes';
import { moveRoutes } from '../moves';
import { setBattery, setGpsStatus } from './participants.service';

export const participantRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.get(
    '/missions/:missionId/participants',
    {
      schema: {
        tags: ['participants'],
        summary: 'List the searchers in a mission with their assignment and last position',
        description: "Commander only: searchers do not see each other's positions (UC-F04).",
        params: MissionParams,
        response: { 200: ParticipantList, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => listParticipants(deps, request.params.missionId),
  );

  app.get(
    '/missions/:missionId/participation',
    {
      schema: {
        tags: ['participants'],
        summary: "The signed-in searcher's own participation: callsign, assignment and task (UC-F05)",
        description: 'Searchers in the mission only. Field reads it again after a lost connection.',
        params: MissionParams,
        response: { 200: OwnParticipation, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: [searchersOnly, missionAccess(db, 'member')],
    },
    (request) => {
      const { searcherId } = searcherOf(request);
      return getOwnParticipation(db, request.params.missionId, searcherId);
    },
  );

  app.put(
    '/missions/:missionId/participation/gps',
    {
      schema: {
        tags: ['participants'],
        summary: "Report whether the searcher's phone has GPS (UC-S01, decision 42)",
        description:
          'Searchers in the mission only. The commander sees "GPS unavailable" at once; a track upload clears it. ' +
          'The time before escalating is TBD and belongs to UC-S04.',
        params: MissionParams,
        body: GpsStatusBody,
        response: { 204: z.null(), 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: [searchersOnly, missionAccess(db, 'member')],
    },
    async (request, reply) => {
      const { searcherId } = searcherOf(request);
      const { missionId } = request.params;
      await setGpsStatus(deps, { missionId, searcherId, available: request.body.available });
      return reply.status(204).send(null);
    },
  );

  app.put(
    '/missions/:missionId/participation/battery',
    {
      schema: {
        tags: ['participants'],
        summary: "Report the searcher's phone battery (UC-C10, decision 13)",
        description:
          'Searchers in the mission only. `level` is a whole percent and `measuredAt` when the phone read it: the ' +
          'newest reading wins, so an older one arriving late changes nothing. The commander sees the change at once. ' +
          'A reading that falls below the low-battery level (20%, POC value; decision 45) records a `battery.low` ' +
          'Timeline event and pushes the searcher once, until the level rises back. ' +
          '409 PARTICIPATION_ENDED after Finish Activity.',
        params: MissionParams,
        body: BatteryBody,
        response: { 204: z.null(), 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: [searchersOnly, missionAccess(db, 'member')],
    },
    async (request, reply) => {
      const { searcherId } = searcherOf(request);
      const { missionId } = request.params;
      await setBattery(deps, { missionId, searcherId, ...request.body });
      return reply.status(204).send(null);
    },
  );

  await app.register(searchRoutes, deps);

  await app.register(commanderRoutes, deps);
  await app.register(moveRoutes, deps);
  await app.register(joinRoutes, deps);
};
