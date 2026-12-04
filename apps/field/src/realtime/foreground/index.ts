import { AppState } from 'react-native';

/**
 * Calls `onActive` each time the app comes back to the foreground, and returns the way to stop. A phone that was in a
 * pocket missed the live events, and the connection may not have noticed yet (a half-open socket is found after a
 * minute or two), so the screens read again at once.
 */
export function onForeground(onActive: () => void): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') onActive();
  });
  return () => subscription.remove();
}
