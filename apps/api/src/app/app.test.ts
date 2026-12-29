import { ApiError, HealthResponse } from '@trace/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../env';
import { createTestApp, resetDb, signInCommander } from '../testing';

describe('api', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;

  beforeAll(async () => {
    ctx = await createTestApp();
    await resetDb(ctx.db);
  });

  afterAll(() => ctx.close());

  it('GET /api/health matches the shared schema', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(HealthResponse.safeParse(res.json()).success).toBe(true);
  });

  it('serves an OpenAPI document generated from the zod schemas', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
    const doc = res.json();
    expect(doc.paths['/api/health']).toBeDefined();
    expect(doc.paths['/api/missions/{missionId}/polygons/{polygonId}']).toBeDefined();
    expect(doc.components.schemas.HealthResponse).toBeDefined();
    expect(doc.components.schemas.MissionPolygon).toBeDefined();
  });

  it('lets the web origin send PATCH and DELETE (CORS preflight)', async () => {
    const res = await ctx.app.inject({
      method: 'OPTIONS',
      url: '/api/missions',
      headers: { origin: loadEnv({}).WEB_ORIGIN, 'access-control-request-method': 'PATCH' },
    });
    const methods = String(res.headers['access-control-allow-methods'])
      .split(',')
      .map((m) => m.trim());
    expect(methods).toEqual(expect.arrayContaining(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']));
  });

  it('lets the web origin read Retry-After, so a refused code request can count down', async () => {
    const res = await ctx.app.inject({ url: '/api/health', headers: { origin: loadEnv({}).WEB_ORIGIN } });
    expect(String(res.headers['access-control-expose-headers']).toLowerCase()).toContain('retry-after');
  });

  it('answers unknown routes with the shared error shape', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/nothing-here' });
    expect(res.statusCode).toBe(404);
    expect(ApiError.parse(res.json()).error.code).toBe('NOT_FOUND');
  });

  it('answers malformed JSON with a validation error', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/missions',
      headers: { ...(await signInCommander(ctx)).headers, 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(res.statusCode).toBe(400);
    expect(ApiError.parse(res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid environment variables at startup', () => {
    expect(() => loadEnv({ PORT: 'not-a-number' })).toThrow(/Invalid environment variables/);
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL is required/);
    expect(() =>
      loadEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://db/trace', API_URL: 'https://api.test' }),
    ).toThrow(/AUTH_SECRET is required/);
  });
});
