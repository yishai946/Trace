/** Postgres' code for a row that breaks a unique constraint. */
const UNIQUE_VIOLATION = '23505';

/** Whether a write failed because the value is taken, on `constraint` alone when one is named. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const cause = error instanceof Error && 'cause' in error ? error.cause : error;
  if (typeof cause !== 'object' || cause === null || !('code' in cause) || cause.code !== UNIQUE_VIOLATION)
    return false;
  return !constraint || ('constraint_name' in cause && cause.constraint_name === constraint);
}
