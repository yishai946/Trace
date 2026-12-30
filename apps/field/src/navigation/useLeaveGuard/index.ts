import { usePreventRemove, useRouter } from 'expo-router';
import { Platform } from 'react-native';

/**
 * While `prevent` is true, closing the screen (the device's back button, a swipe, the browser's back or a router call)
 * is stopped and `onBlocked` gets the way to go on with it. The returned function lifts the guard, so the screen can
 * close itself.
 *
 * In a browser, leaving goes back through the router, because repeating the blocked action would add a second history
 * entry.
 */
export function useLeaveGuard(prevent: boolean, onBlocked: (leave: () => void) => void): () => void {
  const router = useRouter();
  return usePreventRemove(prevent, ({ repeat }) => {
    if (Platform.OS !== 'web') onBlocked(repeat);
    else onBlocked(router.canGoBack() ? () => router.back() : repeat);
  });
}
