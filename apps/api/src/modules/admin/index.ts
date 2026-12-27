import { AdminMe, ApiError } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { adminOf, requireAdminSignIn } from '../../auth/auth.plugin';
import type { Auth } from '../../auth';
import type { Db } from '../../db';
import { getAdminMe } from './admin.service';

/**
 * The routes only an admin (מנהל כוח) may call, under /api/admin (decisions 117 and 118). The sign-in hook refuses
 * everyone else, so a route here needs no role check of its own. Mission routes refuse admins in turn.
 */
export const adminRoutes: FastifyPluginAsyncZod<{ auth: Auth; db: Db }> = async (app, { auth, db }) => {
  requireAdminSignIn(app, { auth, db });

  app.get(
    '/admin/me',
    {
      schema: {
        tags: ['admin'],
        summary: 'The signed-in admin',
        response: { 200: AdminMe, 401: ApiError, 403: ApiError },
      },
    },
    (request) => getAdminMe(db, adminOf(request).userId),
  );
};
