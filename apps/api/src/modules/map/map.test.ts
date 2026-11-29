import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../../testing';

describe('GET /api/map/style.json', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  it('serves the pack style without sign-in, with the key in every tile address', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/map/style.json?key=abc-123' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const style = res.json();
    expect(style.version).toBe(8);
    expect(JSON.stringify(style)).toContain('key=abc-123');
    expect(style.glyphs).toMatch(/^https:\/\//);
  });

  it('refuses a missing or malformed key', async () => {
    for (const url of ['/api/map/style.json', '/api/map/style.json?key=a%26b', '/api/map/style.json?key=']) {
      const res = await ctx.app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(400);
    }
  });
});
