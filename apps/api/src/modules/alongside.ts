/**
 * A read started early, so that it runs alongside the others that follow a commit, and awaited where its result is
 * used: its failure surfaces there, after what was announced before it, and not as an unhandled rejection meanwhile.
 */
export function alongside<T>(read: Promise<T>): Promise<T> {
  read.catch(() => undefined);
  return read;
}
