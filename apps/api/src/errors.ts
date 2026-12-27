import type { ApiError, ErrorCode } from '@trace/schemas';
import type { FastifyInstance } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { reportError } from './monitoring';

/** An expected failure with a status, a stable code for clients and optional details. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue');
/** `commanderId` of a mission an admin creates or hands over must be a commander's account. */
export const notACommander = () =>
  new AppError(400, 'VALIDATION_ERROR', 'commanderId must be the id of a commander account');
export const forbidden = () => new AppError(403, 'FORBIDDEN', 'You are not allowed to do this');
/** An ended mission is read-only; the message says what could not be changed. */
export const missionEnded = (message: string) => new AppError(409, 'MISSION_ENDED', message);
export const participationEnded = (message = 'The activity in this mission has ended') =>
  new AppError(409, 'PARTICIPATION_ENDED', message);
/** The mission cannot end while these searchers have not ended their activity. */
export const searchersInField = (searchers: Array<{ callsign: number; name: string }>) =>
  new AppError(409, 'SEARCHERS_IN_FIELD', 'Searchers are still in the field', { searchers });
/** The mission cannot end while these searchers' SOS is still active. */
export const sosActive = (searchers: Array<{ callsign: number; name: string }>) =>
  new AppError(409, 'SOS_ACTIVE', 'An SOS is still active', { searchers });
export const unsupportedPhoto = (message = 'The photo must be a JPEG, PNG or WebP image') =>
  new AppError(415, 'UNSUPPORTED_PHOTO', message);

export const emailInUse = () => new AppError(409, 'EMAIL_IN_USE', 'This email belongs to another account');
export const phoneInUse = () => new AppError(409, 'PHONE_IN_USE', 'This phone number belongs to another account');

const body = (code: ErrorCode, message: string, details?: unknown): ApiError => ({
  error: details === undefined ? { code, message } : { code, message, details },
});

/** One error shape for every endpoint. Unexpected errors are logged and reported to Sentry, and never reach the client. */
export function registerErrorHandlers(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(body(error.code, error.message, error.details));
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      const issues = error.validation.map((v) => ({ path: v.instancePath, message: v.message }));
      return reply.status(400).send(body('VALIDATION_ERROR', 'The request is invalid', { issues }));
    }
    const status = typeof error === 'object' && error && 'statusCode' in error ? Number(error.statusCode) : 500;
    if (status >= 400 && status < 500) {
      return reply.status(status).send(body('VALIDATION_ERROR', 'The request is invalid'));
    }
    request.log.error(error);
    reportError(error, { requestId: request.id });
    return reply.status(500).send(body('INTERNAL_ERROR', 'Something went wrong'));
  });

  app.setNotFoundHandler((_request, reply) => reply.status(404).send(body('NOT_FOUND', 'Route not found')));
}
