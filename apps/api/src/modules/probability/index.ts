import {
  ApiError,
  MissionParams,
  ProbabilityBasisResponse,
  ProbabilityRecalculation,
  ProbabilityResponse,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import type { ServiceDeps } from '../serviceDeps';
import { readBasis, readProbability } from './probability.read';
import { recalculateProbability } from './probability.recalculate';

export { requestProbability } from './probability.request';
export { refreshOutdatedMaps } from './probability.outdated';
export { refreshTimeLimitedMaps } from './probability.timeLimit';
export { RECONCILE_EVERY_MS, requestMissingMaps } from './probability.reconcile';
export { refreshProbability } from './probability.service';
export type { ProbabilityScheduler } from './probability.scheduler';

const errors = { 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError };

/** The location probability map of a mission (UC-S05, #593). Only the mission's commander sees it (decision 80). */
export const probabilityRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.post(
    '/missions/:missionId/probability/recalculate',
    {
      schema: {
        tags: ['probability'],
        summary: 'Calculate the probability map again now',
        description: 'A second request while one runs shares its result. The same result makes no new version.',
        params: MissionParams,
        response: { 200: ProbabilityRecalculation, ...errors, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => recalculateProbability(deps, request.params.missionId),
  );

  app.get(
    '/missions/:missionId/probability',
    {
      schema: {
        tags: ['probability'],
        summary: 'The latest probability map and its Containment lines',
        description:
          'Says what is missing when no map can be made (the LKP, the category, a book table), and that the terrain ' +
          'data is missing when the map was made without it.',
        params: MissionParams,
        response: { 200: ProbabilityResponse, ...errors },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => readProbability(db, request.params.missionId),
  );

  app.get(
    '/missions/:missionId/probability/basis',
    {
      schema: {
        tags: ['probability'],
        summary: 'What the latest probability map is based on',
        params: MissionParams,
        response: { 200: ProbabilityBasisResponse, ...errors },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => readBasis(db, request.params.missionId),
  );
};
