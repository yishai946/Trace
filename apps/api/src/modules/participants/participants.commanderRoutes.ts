import { ApiError, AssignBody, Participant, ParticipantParams } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { assignParticipant } from './participants.assign';
import { endParticipation } from './participants.service';
import { unassignParticipant } from './participants.unassign';

/** What the commander does to a searcher's place in the mission: assign, unassign and remove. */
export const commanderRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.put(
    '/missions/:missionId/participants/:participantId/assignment',
    {
      schema: {
        tags: ['participants'],
        summary: 'Assign a searcher to a polygon, or move them to another one (UC-C09)',
        description:
          'The mission commander only (decision 7). A move ends the previous assignment, kept in the history, and ' +
          'starts a new search task at Ready (decision 28). Assigning to the same polygon again changes nothing. ' +
          'An unassigned polygon becomes active. 404 POLYGON_NOT_FOUND for a polygon not on the map; 409 ' +
          'SEARCHER_OFFLINE for moving an assigned searcher who is offline (decision 86), SOS_ACTIVE while their SOS is open, MISSION_ENDED or ' +
          'PARTICIPATION_ENDED.',
        params: ParticipantParams,
        body: AssignBody,
        response: { 200: Participant, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request) => {
      const { missionId, participantId } = request.params;
      return assignParticipant(deps, {
        missionId,
        participantId,
        polygonId: request.body.polygonId,
        commanderId: actorOf(request).userId,
      });
    },
  );

  app.delete(
    '/missions/:missionId/participants/:participantId/assignment',
    {
      schema: {
        tags: ['participants'],
        summary: 'Take a searcher off their polygon: waiting for an assignment again (UC-C09, decision 136)',
        description:
          'The mission commander only. The open assignment and search task end; the searcher stays in the mission and ' +
          'is told at once. A searcher without a polygon changes nothing. 409 SEARCHER_OFFLINE in the middle of a ' +
          'search while offline (decision 86), MISSION_ENDED or PARTICIPATION_ENDED.',
        params: ParticipantParams,
        response: { 200: Participant, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => unassignParticipant(deps, { ...request.params, commanderId: actorOf(request).userId }),
  );

  app.post(
    '/missions/:missionId/participants/:participantId/end',
    {
      schema: {
        tags: ['participants'],
        summary: "End a searcher's participation: Activity Ended (UC-C18)",
        description:
          'The mission commander only. An active search task and the open assignment end; the route and what the ' +
          'searcher collected stay. The searcher is told at once and may join the active mission again later. 409 SOS_ACTIVE while their SOS is open.',
        params: ParticipantParams,
        response: { 200: Participant, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => endParticipation(deps, { ...request.params, actor: actorOf(request) }),
  );
};
