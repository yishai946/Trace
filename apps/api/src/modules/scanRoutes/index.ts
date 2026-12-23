import {
  ApiError,
  PolygonScanRoutes,
  ProposeScanRoutesBody,
  SaveScanRoutesBody,
  ScanRoutesParams,
  ScanRoutesProposal,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { proposeScanRoutes } from './scanRoutes.propose';
import { readScanRoutes } from './scanRoutes.read';
import { saveScanRoutes } from './scanRoutes.save';

const PATH = '/missions/:missionId/polygons/:polygonId/scan-routes';

/** Automatic scan routes in a polygon (UC-C27): proposed by TRACE, approved by the commander, sent to the searchers. */
export const scanRouteRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.get(
    PATH,
    {
      schema: {
        tags: ['scan-routes'],
        summary: "The polygon's approved scan routes (UC-C27)",
        params: ScanRoutesParams,
        response: { 200: PolygonScanRoutes, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => readScanRoutes(db, request.params.missionId, request.params.polygonId),
  );

  app.post(
    `${PATH}/proposal`,
    {
      schema: {
        tags: ['scan-routes'],
        summary: 'Propose one scan route per searcher in the polygon (UC-C27)',
        description: 'Needs at least two searchers assigned to the polygon. Nothing is saved or sent.',
        params: ScanRoutesParams,
        body: ProposeScanRoutesBody,
        response: {
          200: ScanRoutesProposal,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
        },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => proposeScanRoutes(deps, { ...request.params, spacingMeters: request.body.spacingMeters }),
  );

  app.put(
    PATH,
    {
      schema: {
        tags: ['scan-routes'],
        summary: "Approve the polygon's scan routes and send them to the searchers (UC-C27)",
        description:
          'Replaces the earlier routes. Every searcher assigned to the polygon needs exactly one route inside it. ' +
          'Blocked while a searcher is Offline (decision 86). Each searcher gets only their own route.',
        params: ScanRoutesParams,
        body: SaveScanRoutesBody,
        response: { 200: PolygonScanRoutes, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => saveScanRoutes(deps, { ...request.params, body: request.body, actor: actorOf(request) }),
  );
};
