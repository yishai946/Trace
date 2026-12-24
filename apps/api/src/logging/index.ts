import {
  LogController,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
  type LogLevel,
} from 'fastify';
import { SENSITIVE_KEYS } from '@trace/monitoring';
import type { Env } from '../env';

/** Where log lines go; Fastify writes to stdout when none is given. */
export interface LogStream {
  write(line: string): void;
}

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

declare module 'fastify' {
  interface FastifyContextConfig {
    /** The level of this route's successful `request completed` line. Routes called very often (health, GPS) use `debug`. */
    requestLogLevel?: LogLevel;
  }
}

/** `info` in production and locally, nothing in tests. `LOG_LEVEL=debug` adds every read request. */
export function defaultLogLevel(nodeEnv: 'development' | 'test' | 'production'): (typeof LOG_LEVELS)[number] {
  return nodeEnv === 'test' ? 'silent' : 'info';
}

/** A request slower than this (in ms) is logged at `warn` whatever its route. */
export const SLOW_REQUEST_MS = 1000;

/**
 * The level of a request's `request completed` line. Failed (4xx, 5xx) and slow requests are `warn`. Of the rest,
 * only requests that change something (anything but GET and HEAD) are `info`; reads, which the apps poll all day, and
 * routes that set `requestLogLevel` are `debug`.
 */
export function requestLogLevel(request: FastifyRequest, statusCode: number, responseTimeMs: number): LogLevel {
  if (statusCode >= 400 || responseTimeMs > SLOW_REQUEST_MS) return 'warn';
  const configured = request.routeOptions.config.requestLogLevel;
  if (configured) return configured;
  return request.method === 'GET' || request.method === 'HEAD' ? 'debug' : 'info';
}

/**
 * Fields that never reach the log (`SENSITIVE_KEYS` of `@trace/monitoring`, the list the error reports use too). Pino
 * replaces them with `[Redacted]`, at the top level of a log object and one level down.
 */
const accessor = (key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `["${key}"]`);
export const REDACT_PATHS = [
  ...SENSITIVE_KEYS.flatMap((key) => [accessor(key).replace(/^\./, ''), `*${accessor(key)}`]),
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
];

/**
 * One `request completed` line per request instead of Fastify's two (`incoming request` and `request completed`), at
 * the level `requestLogLevel` picks. Unexpected failures are also logged at `error` by the error handler.
 */
class RequestLogController extends LogController {
  override incomingRequest() {}

  override requestCompleted(_error: Error | null | undefined, request: FastifyRequest, reply: FastifyReply) {
    const responseTime = Math.round(reply.elapsedTime);
    const level = requestLogLevel(request, reply.statusCode, responseTime);
    request.log[level]({ req: request, statusCode: reply.statusCode, responseTime }, 'request completed');
  }
}

interface LogTarget {
  target: string;
  level: string;
  options: Record<string, unknown>;
}

/**
 * Ships every line to Grafana Cloud Loki through `pino-loki` (a worker thread, so a slow network never blocks a
 * request). Only `app`, `environment` and `level` are labels; `reqId` stays a JSON field, searched with `| json`.
 * Null unless all of LOKI_URL, LOKI_USER and LOKI_TOKEN are set.
 */
export function logShippingTarget(env: Env): LogTarget | null {
  if (!env.LOKI_URL || !env.LOKI_USER || !env.LOKI_TOKEN) return null;
  return {
    target: 'pino-loki',
    level: env.LOG_LEVEL,
    options: {
      host: env.LOKI_URL,
      basicAuth: { username: env.LOKI_USER, password: env.LOKI_TOKEN },
      labels: { app: 'trace-api', environment: env.SENTRY_ENVIRONMENT },
    },
  };
}

/**
 * Fastify's logging: level from the environment, sensitive fields censored, lines on stdout and in Loki when it is
 * configured. Tests pass a stream to read the log; nothing is shipped then.
 */
export function serverLogOptions(env: Env, stream?: LogStream): Pick<FastifyServerOptions, 'logger' | 'logController'> {
  const shipping = stream ? null : logShippingTarget(env);
  const destination = stream
    ? { stream }
    : shipping
      ? {
          transport: {
            targets: [{ target: 'pino/file', level: env.LOG_LEVEL, options: { destination: 1 } }, shipping],
          },
        }
      : {};
  return {
    logger: {
      level: env.LOG_LEVEL,
      redact: REDACT_PATHS,
      // No `pid` and `hostname` on every line; a request is its method and path (no query, no client address).
      base: null,
      serializers: {
        req: (request: { method?: string; url?: string }) => ({
          method: request.method,
          url: request.url?.split('?')[0],
        }),
      },
      ...destination,
    },
    logController: new RequestLogController(),
  };
}
