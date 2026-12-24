import {
  ApiError,
  SaveSearcherFieldProfileBody,
  SaveSearcherProfileBody,
  SearcherFieldProfile,
  SearcherProfile,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { actorOf, searcherOf } from '../../auth/auth.plugin';
import { searchersOnly, searcherSessionsOnly } from '../../auth/auth.access';
import { notFound } from '../../errors';
import type { ServiceDeps } from '../serviceDeps';
import { deleteFieldProfile, getFieldProfile, saveFieldProfile } from './searchers.profile';
import { getOwnProfile, saveOwnProfile } from './searchers.service';

export const searcherRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  app.get(
    '/searchers/me',
    {
      schema: {
        tags: ['searchers'],
        summary: "Get the signed-in searcher's profile",
        description: 'Answers 404 until the searcher has entered a name on first sign-in (UC-F01).',
        response: { 200: SearcherProfile, 401: ApiError, 403: ApiError, 404: ApiError },
      },
      preHandler: searcherSessionsOnly,
    },
    async (request) => {
      const profile = await getOwnProfile(db, actorOf(request).userId);
      if (!profile) throw notFound('Searcher profile');
      return profile;
    },
  );

  app.put(
    '/searchers/me',
    {
      schema: {
        tags: ['searchers'],
        summary: "Enter or change the signed-in searcher's name",
        description: 'UC-F01: on first sign-in the searcher enters a name; this creates their profile.',
        body: SaveSearcherProfileBody,
        response: { 200: SearcherProfile, 400: ApiError, 401: ApiError, 403: ApiError },
      },
      preHandler: searcherSessionsOnly,
    },
    (request) => saveOwnProfile(db, { userId: actorOf(request).userId, name: request.body.name }),
  );

  app.get(
    '/searchers/me/profile',
    {
      schema: {
        tags: ['searchers'],
        summary: "The signed-in searcher's profile for assignment (UC-F18)",
        description: 'Empty, with `updatedAt` null, until the searcher fills in something. Kept between missions.',
        response: { 200: SearcherFieldProfile, 401: ApiError, 403: ApiError },
      },
      preHandler: searchersOnly,
    },
    (request) => getFieldProfile(db, searcherOf(request).searcherId),
  );

  app.put(
    '/searchers/me/profile',
    {
      schema: {
        tags: ['searchers'],
        summary: "Save the signed-in searcher's profile for assignment (UC-F18)",
        description:
          'Replaces the whole profile: a field left out is cleared. Every field is optional. The commander of each ' +
          'mission the searcher is in gets the change in realtime.',
        body: SaveSearcherFieldProfileBody,
        response: { 200: SearcherFieldProfile, 400: ApiError, 401: ApiError, 403: ApiError },
      },
      preHandler: searchersOnly,
    },
    (request) => saveFieldProfile(deps, searcherOf(request).searcherId, request.body),
  );

  app.delete(
    '/searchers/me/profile',
    {
      schema: {
        tags: ['searchers'],
        summary: "Delete the signed-in searcher's profile for assignment (UC-F18)",
        description: 'Deletes every field; the commander no longer sees them.',
        response: { 204: z.null(), 401: ApiError, 403: ApiError },
      },
      preHandler: searchersOnly,
    },
    async (request, reply) => {
      await deleteFieldProfile(deps, searcherOf(request).searcherId);
      return reply.code(204).send(null);
    },
  );
};
