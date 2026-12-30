import { useIsFocused, usePreventRemove, useRouter } from 'expo-router';
import { Platform } from 'react-native';

/**
 * While `prevent` is true, closing the screen (the device's back button, a swipe, the browser's back or a router call)
 * is stopped and `onBlocked` gets the way to go on with it. The returned function lifts the guard, so the screen can
 * close itself.
 *
 * In a browser, "back" on a screen opened over the guarded one (SOS) would drop it too: it goes back through the router
 * instead, which keeps the form and what was typed. Leaving also goes through the router, because repeating the blocked
 * action would add a second history entry.
 */
export function useLeaveGuard(prevent: boolean, onBlocked: (leave: () => void) => void): () => void {
  const router = useRouter();
  const focused = useIsFocused();
  return usePreventRemove(prevent, ({ repeat }) => {
    if (Platform.OS !== 'web') onBlocked(repeat);
    else if (!focused) router.back();
    else onBlocked(router.canGoBack() ? () => router.back() : repeat);
  });
}
