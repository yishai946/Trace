import type { Socket } from 'socket.io-client';

/** Wait before trying again after the server refused a connection or a join for a passing reason. */
export const RETRY_MS = 5_000;

/** One pending retry at a time: a newer one replaces it, `cancel` drops it. */
export function createRetry() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => clearTimeout(timer);
  return {
    cancel,
    later(action: () => void) {
      cancel();
      timer = setTimeout(action, RETRY_MS);
    },
  };
}

/**
 * Connects again after the server refused the connection. Socket.IO retries a connection it could not make, but not
 * one the server turned down (`active` is then false).
 */
export function reconnectLater(socket: Pick<Socket, 'active' | 'connect'>, retry: ReturnType<typeof createRetry>) {
  if (!socket.active) retry.later(() => socket.connect());
}
