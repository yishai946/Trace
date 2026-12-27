import { groundReason } from '@trace/domain';
import { ApiError, GroundType, MissionParams, TerrainStatus } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import type { ServiceDeps } from '../serviceDeps';
import { inferredGround } from './terrain.ground';
import { retryMissionTerrain, terrainStatusOf } from './terrain.mission';

export const terrainRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.get(
    '/missions/:missionId/terrain',
    {
      schema: {
        tags: ['terrain'],
        summary: "Whether the terrain of the mission's area is loaded (the probability map shows when it is missing)",
        params: MissionParams,
        response: { 200: TerrainStatus, 400: ApiError, 401: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'member'),
    },
    (request) => terrainStatusOf(db, request.params.missionId),
  );

  app.get(
    '/missions/:missionId/ground-type',
    {
      schema: {
        tags: ['terrain'],
        summary: "The ground type worked out from the mission's last known point (decision 127)",
        description:
          'Climate from the point, urban or mountain or flat from the terrain around it. Null while the terrain is not ' +
          'loaded or says too little. It applies when the commander has not chosen a ground type.',
        params: MissionParams,
        response: { 200: GroundType, 400: ApiError, 401: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'member'),
    },
    async (request) => {
      const ground = await inferredGround(db, request.params.missionId);
      return { inferred: ground?.type ?? null, reason: ground ? groundReason(ground) : null };
    },
  );

  app.post(
    '/missions/:missionId/terrain/retry',
    {
      schema: {
        tags: ['terrain'],
        summary: 'Try loading the terrain again after it failed',
        params: MissionParams,
        response: { 200: TerrainStatus, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => retryMissionTerrain(deps, request.params.missionId),
  );
};
