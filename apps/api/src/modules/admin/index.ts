import { AdminMe, ApiError } from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { adminOf, requireAdminSignIn } from '../../auth/auth.plugin';
import type { Auth } from '../../auth';
import type { ServiceDeps } from '../serviceDeps';
import { adminCommanderRoutes } from './admin.commanderRoutes';
import { adminMissionRoutes } from './admin.missionRoutes';
import { adminProfileRoutes } from './admin.profileRoutes';
import { getAdminMe } from './admin.service';

/**
 * The routes only an admin (מנהל כוח) may call, under /api/admin (decisions 118 and 119). The sign-in hook refuses
 * everyone else, so a route here needs no role check of its own. Mission routes refuse admins in turn.
 */
export const adminRoutes: FastifyPluginAsyncZod<{ auth: Auth; deps: ServiceDeps }> = async (app, { auth, deps }) => {
  const { db } = deps;
  requireAdminSignIn(app, { auth, db });
  await app.register(adminMissionRoutes, deps);
  await app.register(adminProfileRoutes, deps);
  await app.register(adminCommanderRoutes, { auth, db });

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
