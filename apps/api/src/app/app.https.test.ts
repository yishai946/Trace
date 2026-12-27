import { afterAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../testing';

const production = {
  NODE_ENV: 'production',
  AUTH_SECRET: 'x'.repeat(32),
  API_URL: 'https://api.example.net',
  WEB_ORIGIN: 'https://command.example.net',
  BUCKET_ENDPOINT: 'https://bucket.example.net',
  BUCKET_NAME: 'trace-photos',
  BUCKET_ACCESS_KEY_ID: 'key',
  BUCKET_SECRET_ACCESS_KEY: 'secret',
};

describe('Strict-Transport-Security (#900)', () => {
  const closers: Array<() => Promise<unknown>> = [];
  afterAll(() => Promise.all(closers.map((close) => close())));

  it('is sent in production, so browsers keep to https for the API', async () => {
    const ctx = await createTestApp(production);
    closers.push(ctx.close);
    const res = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
  });

  it('is not sent in development, where the API runs on plain http', async () => {
    const ctx = await createTestApp();
    closers.push(ctx.close);
    const res = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.headers['strict-transport-security']).toBeUndefined();
  });
});
