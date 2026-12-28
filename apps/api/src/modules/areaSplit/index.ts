import { ApiError, AreaSplitRequest, AreaSplitResponse, MissionParams } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import type { ServiceDeps } from '../serviceDeps';
import { proposeSplit } from './areaSplit.service';

/** The smart split of the search into areas (decision 134). Only the mission's commander asks for it. */
export const areaSplitRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, { db, areaDescriber }) => {
  app.post(
    '/missions/:missionId/area-split',
    {
      schema: {
        tags: ['probability'],
        summary: 'Propose a split of a Containment level into search areas, by the heat map, the terrain and barriers',
        description:
          'Saves nothing: the commander edits the proposal and saves each area as a polygon. Ground that a polygon ' +
          'already holds, and ground not searchable on foot, is left out.',
        params: MissionParams,
        body: AreaSplitRequest,
        response: { 200: AreaSplitResponse, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => proposeSplit(db, request.params.missionId, request.body, areaDescriber),
  );
};
