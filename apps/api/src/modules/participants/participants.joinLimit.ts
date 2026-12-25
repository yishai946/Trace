import type { FastifyReply } from 'fastify';
import { AppError } from '../../errors';

/** How many wrong join codes one searcher may try per window. The spec sets no value; the owner's answer on #789. */
export const JOIN_CODE_LIMIT = { windowSeconds: 60, max: 30 } as const;

/**
 * Stops a searcher from guessing join codes: runs a look-up of a code and counts it when no mission has that code.
 * Once the window is used up every code is refused (429 with Retry-After), the right one too, or the answer would
 * still tell them apart.
 */
// shortcut: counted in this process only, like the realtime rooms; with more API instances, keep it in the database.
export function createJoinLimit() {
  const tries = new Map<string, number[]>();

  return async function limit<T>(searcherId: string, reply: FastifyReply, lookUp: () => Promise<T>): Promise<T> {
    const windowMs = JOIN_CODE_LIMIT.windowSeconds * 1000;
    const now = Date.now();
    const recent = (tries.get(searcherId) ?? []).filter((at) => at > now - windowMs);
    tries.set(searcherId, recent);
    const oldest = recent[0];
    if (oldest !== undefined && recent.length >= JOIN_CODE_LIMIT.max) {
      reply.header('retry-after', Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)));
      throw new AppError(429, 'TOO_MANY_JOIN_ATTEMPTS', 'Too many wrong join codes. Try again shortly.');
    }
    // Taken before the look-up, so requests sent together cannot all pass the check.
    recent.push(now);
    let wrongCode = false;
    try {
      return await lookUp();
    } catch (error) {
      wrongCode = error instanceof AppError && error.code === 'NOT_FOUND';
      throw error;
    } finally {
      if (!wrongCode) {
        const current = tries.get(searcherId) ?? [];
        const index = current.indexOf(now);
        if (index >= 0) current.splice(index, 1);
        if (current.length === 0) tries.delete(searcherId);
      }
    }
  };
}
