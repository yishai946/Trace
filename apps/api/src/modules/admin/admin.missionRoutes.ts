import { MAX_PHOTO_BYTES, PHOTO_TYPES } from '@trace/domain';
import {
  AdminCreateMissionBody,
  AdminMissionPage,
  AdminMissionsQuery,
  AdminMissionParams,
  AdminStats,
  AdminStatsQuery,
  AdminMissionRef,
  ApiError,
  ReplaceCommanderBody,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { adminOf } from '../../auth/auth.plugin';
import { unsupportedPhoto } from '../../errors';
import { acceptPhotoBodies, photoUploadError } from '../photoUpload';
import type { ServiceDeps } from '../serviceDeps';
import { listAllMissions } from './admin.list';
import { missionStats } from './admin.stats';
import { createMissionForAdmin, replaceCommander, setPhotoForAdmin } from './admin.missions';

/** What an admin does with missions: opens one, sends its photo and hands it to another commander (UC-C02). */
export const adminMissionRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  acceptPhotoBodies(app);

  app.get(
    '/admin/missions',
    {
      schema: {
        tags: ['admin'],
        summary: 'Every mission of every commander, newest first (UC-C30)',
        description:
          'View only. Each item holds the mission, its commander, state and outcome, times, searcher count, coverage and last known point. It never holds the missing person details, searcher positions, reports or messages (decision 120).',
        querystring: AdminMissionsQuery,
        response: { 200: AdminMissionPage, 400: ApiError, 401: ApiError, 403: ApiError },
      },
    },
    (request) => listAllMissions(deps.db, request.query),
  );

  app.get(
    '/admin/stats',
    {
      schema: {
        tags: ['admin'],
        summary: 'Summary numbers of the missions opened in a date range (UC-C30)',
        description:
          'Missions by state and outcome, average duration, searchers and coverage, SOS alerts and missing person categories. Counts only; nothing about a person or a position.',
        querystring: AdminStatsQuery,
        response: { 200: AdminStats, 400: ApiError, 401: ApiError, 403: ApiError },
      },
    },
    (request) => missionStats(deps.db, request.query),
  );

  app.post(
    '/admin/missions',
    {
      schema: {
        tags: ['admin'],
        summary: 'Create a mission and give it to a commander (UC-C02)',
        description:
          'The mission starts active, with a join code. The response carries none of the missing person details.',
        body: AdminCreateMissionBody,
        response: { 201: AdminMissionRef, 400: ApiError, 401: ApiError, 403: ApiError },
      },
    },
    async (request, reply) =>
      reply.status(201).send(await createMissionForAdmin(deps, adminOf(request).userId, request.body)),
  );

  app.put(
    '/admin/missions/:missionId/photo',
    {
      schema: {
        tags: ['admin'],
        summary: "Send the missing person's photo of a mission the admin created (UC-C02)",
        description: `The body is the image itself: JPEG, PNG or WebP, at most ${MAX_PHOTO_BYTES / 1024 / 1024} MB. Nothing comes back.`,
        params: AdminMissionParams,
        consumes: [...PHOTO_TYPES],
        response: {
          204: z.null(),
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
          413: ApiError,
          415: ApiError,
        },
      },
      errorHandler: (error) => {
        throw photoUploadError(error);
      },
    },
    async (request, reply) => {
      const body: unknown = request.body;
      if (!Buffer.isBuffer(body)) throw unsupportedPhoto('Send the photo as an image');
      await setPhotoForAdmin(deps, adminOf(request).userId, request.params.missionId, body);
      return reply.status(204).send(null);
    },
  );

  app.put(
    '/admin/missions/:missionId/commander',
    {
      schema: {
        tags: ['admin'],
        summary: 'Hand a mission that has not ended to another commander (decision 122)',
        params: AdminMissionParams,
        body: ReplaceCommanderBody,
        response: { 200: AdminMissionRef, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
    },
    (request) => replaceCommander(deps, adminOf(request).userId, request.params.missionId, request.body.commanderId),
  );
};
