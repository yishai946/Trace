import { maptilerProvider, offlinePackStyle } from '@trace/map';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';

/**
 * The offline map pack downloads its style from an address. MapLibre Native fetches it through the network file
 * source only (HTTP on Android), so a style file on the phone is rejected and the download never starts. The style is
 * built from the tile key the app already ships, so there is nothing secret here and no sign-in: the native
 * downloader cannot send the bearer token.
 */
export const mapRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/map/style.json',
    {
      schema: {
        tags: ['map'],
        summary: 'Map style for the offline pack',
        querystring: z.object({ key: z.string().regex(/^[\w-]{1,128}$/) }),
      },
    },
    async (request, reply) => {
      // Rebuilt from the key on each request: a resumed pack reads it again, and it must match the app's own style.
      return reply.header('cache-control', 'no-store').send(offlinePackStyle(maptilerProvider(request.query.key)));
    },
  );
};
