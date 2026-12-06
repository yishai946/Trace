import { ApiError, MissionParams, TrackPointsBody, TrackPointsResult } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess, searchersOnly } from '../../auth/auth.access';
import { searcherOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { recordTrackPoints } from './tracking.service';

export const trackingRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.post(
    '/missions/:missionId/track-points',
    {
      // Every searcher's phone calls this every few seconds; one line each would drown the log.
      config: { requestLogLevel: 'debug' },
      schema: {
        tags: ['tracking'],
        summary: "Upload a batch of the searcher's own GPS points (UC-S01)",
        description:
          'Searchers in the mission only. Each point keeps when it was recorded and what for (`search` while ' +
          'Searching, `safety` otherwise). Points are not stored: they become the hex cells they covered (decision ' +
          '103), so a repeated upload adds nothing. `duplicates` is always 0. The newest point becomes the last ' +
          'position, sent at once to the commander. 409 PARTICIPATION_ENDED after ' +
          'Finish Activity.',
        params: MissionParams,
        body: TrackPointsBody,
        response: { 200: TrackPointsResult, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: [searchersOnly, missionAccess(db, 'member')],
    },
    async (request) => {
      const { searcherId } = searcherOf(request);
      const { missionId } = request.params;
      return recordTrackPoints(deps, { missionId, searcherId, body: request.body });
    },
  );
};
