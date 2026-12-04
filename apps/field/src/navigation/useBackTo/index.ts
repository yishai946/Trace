import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * Android's "back" runs `onBack` instead of the default while `enabled`. Used where the default would leave the app
 * from a screen that has a place of its own to go back to. A screen kept under another one passes `enabled` false.
 */
export function useBackTo(onBack: () => void, enabled = true): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack, enabled]);
}
