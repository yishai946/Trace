import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { createDb } from '../db';
import { loadEnv } from '../env';
import { resetDb } from '../testing';
import { TEST_DATABASE_URL } from '../testing/testing.config';
import { defaultLogLevel, logShippingTarget, requestLogLevel, serverLogOptions } from '.';
import type { FastifyRequest } from 'fastify';

/** Collects every JSON line the logger writes. */
function captureLogs() {
  const lines: Array<Record<string, unknown>> = [];
  const stream = new Writable({
    write(chunk, _encoding, done) {
      for (const line of String(chunk).split('\n').filter(Boolean)) lines.push(JSON.parse(line));
      done();
    },
  });
  return { lines, stream };
}

describe('defaultLogLevel', () => {
  it('logs info in production and locally, and nothing in tests', () => {
    expect(defaultLogLevel('production')).toBe('info');
    expect(defaultLogLevel('development')).toBe('info');
    expect(defaultLogLevel('test')).toBe('silent');
  });

  it('is what LOG_LEVEL falls back to, and an explicit LOG_LEVEL wins', () => {
    expect(loadEnv({ NODE_ENV: 'development' }).LOG_LEVEL).toBe('info');
    expect(loadEnv({ NODE_ENV: 'test' }).LOG_LEVEL).toBe('silent');
    expect(loadEnv({ NODE_ENV: 'development', LOG_LEVEL: 'warn' }).LOG_LEVEL).toBe('warn');
  });
});

describe('requestLogLevel', () => {
  const request = (method: string, configured?: 'debug') =>
    ({ method, routeOptions: { config: { requestLogLevel: configured } } }) as unknown as FastifyRequest;

  it('keeps successful reads out of the info log and logs writes at info', () => {
    expect(requestLogLevel(request('GET'), 200, 12)).toBe('debug');
    expect(requestLogLevel(request('POST'), 201, 12)).toBe('info');
    expect(requestLogLevel(request('PATCH', 'debug'), 200, 12)).toBe('debug');
  });

  it('warns about failed and slow requests whatever the route says', () => {
    expect(requestLogLevel(request('GET'), 404, 5)).toBe('warn');
    expect(requestLogLevel(request('POST', 'debug'), 500, 5)).toBe('warn');
    expect(requestLogLevel(request('GET', 'debug'), 200, 1500)).toBe('warn');
  });
});

describe('log shipping to Loki', () => {
  const loki = { LOKI_URL: 'https://logs.example.net', LOKI_USER: '123', LOKI_TOKEN: 'glc_secret' };

  it('has no target unless Loki is configured', () => {
    expect(logShippingTarget(loadEnv({}))).toBeNull();
    expect(serverLogOptions(loadEnv({})).logger).not.toHaveProperty('transport');
  });

  it('labels lines with the app and environment and signs in with the user and token', () => {
    const env = loadEnv({ ...loki, SENTRY_ENVIRONMENT: 'staging' });
    expect(logShippingTarget(env)).toMatchObject({
      target: 'pino-loki',
      options: {
        host: 'https://logs.example.net',
        basicAuth: { username: '123', password: 'glc_secret' },
        labels: { app: 'trace-api', environment: 'staging' },
      },
    });
  });

  it('keeps writing to stdout and adds the Loki target', () => {
    const { logger } = serverLogOptions(loadEnv(loki));
    expect(logger).toMatchObject({ transport: { targets: [{ target: 'pino/file' }, { target: 'pino-loki' }] } });
  });

  it('does not ship when a test reads the log through a stream', () => {
    const { logger } = serverLogOptions(loadEnv(loki), captureLogs().stream);
    expect(logger).not.toHaveProperty('transport');
  });
});

describe('api logging', () => {
  const database = createDb(TEST_DATABASE_URL);
  const logs = captureLogs();
  let app: Awaited<ReturnType<typeof buildApp>>['app'];

  beforeAll(async () => {
    await resetDb(database.db);
    ({ app } = await buildApp({
      env: loadEnv({ NODE_ENV: 'development', LOG_LEVEL: 'info', DATABASE_URL: TEST_DATABASE_URL }),
      db: database.db,
      logStream: logs.stream,
    }));
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  const linesFor = (url: string) => logs.lines.filter((line) => JSON.stringify(line).includes(url));

  it('writes one short line per failed request with its method, path and status', async () => {
    await app.inject({ method: 'GET', url: '/api/missions?lat=31.77&lng=35.21' });
    const lines = linesFor('/api/missions');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ level: 40, msg: 'request completed', statusCode: 401 });
    expect(lines[0]?.req).toEqual({ method: 'GET', url: '/api/missions' });
    expect(lines[0]?.responseTime).toEqual(expect.any(Number));
    expect(lines[0]).not.toHaveProperty('pid');
    expect(lines[0]).not.toHaveProperty('hostname');
  });

  it('logs a successful request that changes something at info', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/auth/phone-number/send-otp',
      payload: { phoneNumber: '+972501234567' },
    });
    const line = logs.lines.find((l) => l.msg === 'request completed' && JSON.stringify(l).includes('send-otp'));
    expect(line).toMatchObject({ level: 30, statusCode: 200 });
  });

  it('keeps successful reads such as the health check out of the info log', async () => {
    await app.inject({ method: 'GET', url: '/api/health' });
    expect(linesFor('/health')).toEqual([]);
  });

  it('censors secrets, phone numbers and coordinates', () => {
    app.log.info(
      {
        token: 'session-token',
        password: 'hunter2',
        phoneNumber: '+972501234567',
        searcher: { phone: '+972501234567', lat: 31.77, lng: 35.21 },
        req: { headers: { authorization: 'Bearer abc', cookie: 'session=abc' } },
      },
      'redaction check',
    );
    const line = JSON.stringify(logs.lines.find((l) => l.msg === 'redaction check'));
    for (const secret of ['session-token', 'hunter2', '+972501234567', '31.77', '35.21', 'Bearer abc', 'session=abc']) {
      expect(line).not.toContain(secret);
    }
  });

  it('logs the development sign-in code without the full phone number', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/auth/phone-number/send-otp',
      payload: { phoneNumber: '+972501234567' },
    });
    const line = logs.lines.filter((l) => l.msg === 'Sign-in code (development only, not sent by SMS)').at(-1);
    expect(line).toMatchObject({ phoneEnding: '4567', code: expect.any(String) });
    expect(JSON.stringify(line)).not.toContain('+972501234567');
  });
});
