const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The simulator invents searchers and reads sign-in codes, so it only ever touches this machine. */
export function assertLocal(url: string, what: string): void {
  if (!LOCAL_HOSTS.has(new URL(url).hostname)) throw new Error(`${what} must be on this machine, got ${url}`);
}
