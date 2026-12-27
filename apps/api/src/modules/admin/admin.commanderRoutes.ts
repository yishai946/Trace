import { AdminCommander, AdminCommanderList, ApiError, CreateCommanderBody } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Auth } from '../../auth';
import type { Db } from '../../db';
import { createCommanderAccount, listCommanders } from './admin.commanders';

/** What an admin does with commander accounts: lists them and makes a new one (UC-C31). */
export const adminCommanderRoutes: FastifyPluginAsyncZod<{ auth: Auth; db: Db }> = async (app, { auth, db }) => {
  app.get(
    '/admin/commanders',
    {
      schema: {
        tags: ['admin'],
        summary: 'The commanders a mission can be given to',
        response: { 200: AdminCommanderList, 401: ApiError, 403: ApiError },
      },
    },
    () => listCommanders(db),
  );

  app.post(
    '/admin/commanders',
    {
      schema: {
        tags: ['admin'],
        summary: 'Create a commander account (UC-C31)',
        description: 'The admin hands the first password to the commander; no email is sent (decision 123).',
        body: CreateCommanderBody,
        response: { 201: AdminCommander, 400: ApiError, 401: ApiError, 403: ApiError, 409: ApiError },
      },
    },
    async (request, reply) => reply.status(201).send(await createCommanderAccount(auth, db, request.body)),
  );
};
