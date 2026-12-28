import { isSignedOutError } from '../auth';

/**
 * The session was never read, so signed in or out is unknown. Stays true while a retry is running, when the query is
 * pending again and holds no error.
 */
export const isSessionUnreadable = (session: { data?: unknown; error: unknown; errorUpdateCount: number }) =>
  session.data === undefined && session.errorUpdateCount > 0 && !isSignedOutError(session.error);
