import { usePreventRemove } from 'expo-router';

/**
 * While `prevent` is true, closing the screen (the device's back button, a swipe, the browser's back or a router call)
 * is stopped and `onBlocked` gets the way to go on with it. The returned function lifts the guard, so the screen can
 * close itself.
 */
export function useLeaveGuard(prevent: boolean, onBlocked: (leave: () => void) => void): () => void {
  return usePreventRemove(prevent, ({ repeat }) => onBlocked(repeat));
}
