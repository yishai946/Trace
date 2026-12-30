import {
  ApiError,
  PolygonCoverageCellsList,
  PolygonTerrainList,
  CreatePolygonBody,
  CreatePolygonsBody,
  DeletePolygonsBody,
  DeletePolygonsResponse,
  MissionParams,
  MissionPolygon,
  MissionPolygonList,
  PolygonParams,
  SetPolygonStatusBody,
  UpdatePolygonBody,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { listCoverageCells } from './polygons.coverageCells';
import { listPolygonTerrain } from './polygons.terrain';
import { setPolygonStatus } from './polygons.status';
import { createPolygons } from './polygons.createMany';
import { deletePolygon, deletePolygons } from './polygons.delete';
import { createPolygon, listPolygons, updatePolygon } from './polygons.service';

export const polygonRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.get(
    '/missions/:missionId/polygons',
    {
      schema: {
        tags: ['polygons'],
        summary: 'List the polygons on the active map',
        params: MissionParams,
        response: { 200: MissionPolygonList, 400: ApiError, 401: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'member'),
    },
    (request) => listPolygons(db, request.params.missionId),
  );

  app.get(
    '/missions/:missionId/coverage-cells',
    {
      schema: {
        tags: ['polygons'],
        summary: 'The hex cells covered so far in each polygon, with how many searchers covered each',
        params: MissionParams,
        response: { 200: PolygonCoverageCellsList, 400: ApiError, 401: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'member'),
    },
    (request) =>
      listCoverageCells(db, request.params.missionId, { withSearchers: actorOf(request).role === 'commander' }),
  );

  app.get(
    '/missions/:missionId/polygon-terrain',
    {
      schema: {
        tags: ['polygons'],
        summary: 'The steepness and main land cover of each polygon, for assigning searchers by profile (UC-C26)',
        params: MissionParams,
        response: { 200: PolygonTerrainList, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => listPolygonTerrain(db, request.params.missionId),
  );

  app.post(
    '/missions/:missionId/polygons',
    {
      schema: {
        tags: ['polygons'],
        summary: 'Draw a polygon (UC-C06)',
        params: MissionParams,
        body: CreatePolygonBody,
        response: { 201: MissionPolygon, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request, reply) => {
      const { missionId } = request.params;
      return reply.status(201).send(await createPolygon(deps, missionId, request.body, actorOf(request)));
    },
  );

  app.post(
    '/missions/:missionId/polygons/batch',
    {
      schema: {
        tags: ['polygons'],
        summary: 'Draw several polygons at once, all or none (UC-C06)',
        params: MissionParams,
        body: CreatePolygonsBody,
        response: {
          201: MissionPolygonList,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
        },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request, reply) => {
      const { missionId } = request.params;
      return reply.status(201).send(await createPolygons(deps, missionId, request.body, actorOf(request)));
    },
  );

  app.patch(
    '/missions/:missionId/polygons/:polygonId',
    {
      schema: {
        tags: ['polygons'],
        summary: 'Rename a polygon or change its boundary (UC-C06)',
        description:
          'Returns 409 SEARCHERS_OUTSIDE_POLYGON with the affected searchers when the new boundary leaves assigned ' +
          'searchers outside. Send again with confirmSearchersOutside: true after the commander confirms.',
        params: PolygonParams,
        body: UpdatePolygonBody,
        response: { 200: MissionPolygon, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request) => {
      const { missionId, polygonId } = request.params;
      return updatePolygon(deps, { missionId, polygonId, input: request.body, actor: actorOf(request) });
    },
  );

  app.delete(
    '/missions/:missionId/polygons/:polygonId',
    {
      schema: {
        tags: ['polygons'],
        summary: 'Delete a polygon from the active map (UC-C06). Its history stays.',
        params: PolygonParams,
        response: { 204: z.null(), 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request, reply) => {
      const { missionId, polygonId } = request.params;
      await deletePolygon(deps, missionId, polygonId, actorOf(request));
      return reply.status(204).send(null);
    },
  );

  app.post(
    '/missions/:missionId/polygons/delete',
    {
      schema: {
        tags: ['polygons'],
        summary: 'Delete several polygons at once (UC-C06). Their history stays.',
        description: 'A polygon with active searchers is not deleted and is listed in keptIds.',
        params: MissionParams,
        body: DeletePolygonsBody,
        response: {
          200: DeletePolygonsResponse,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
        },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request) => deletePolygons(deps, request.params.missionId, request.body.polygonIds, actorOf(request)),
  );

  app.put(
    '/missions/:missionId/polygons/:polygonId/status',
    {
      schema: {
        tags: ['polygons'],
        summary: 'Mark a polygon Completed, or return it to Active (UC-C07)',
        description:
          'Completed works at any Coverage. Returns 409 POLYGON_SEARCHERS_ACTIVE with the searchers whose tasks ' +
          'would end; send again with confirmActiveSearchers: true after the commander confirms. 409 SEARCHER_OFFLINE ' +
          'while one of them is Offline in the middle of a search (decision 86). Active is only a ' +
          'way back from Completed (409 INVALID_STATUS_CHANGE otherwise). Coverage cannot be set.',
        params: PolygonParams,
        body: SetPolygonStatusBody,
        response: { 200: MissionPolygon, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    async (request) => {
      const { missionId, polygonId } = request.params;
      return setPolygonStatus(deps, { missionId, polygonId, input: request.body, actor: actorOf(request) });
    },
  );
};
