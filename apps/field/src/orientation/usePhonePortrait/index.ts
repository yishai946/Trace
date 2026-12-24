import { lockAsync, OrientationLock } from 'expo-screen-orientation';
import { useEffect } from 'react';
import { Dimensions, Platform } from 'react-native';

/** The shortest screen side of a tablet, in dp: Android's `sw600dp`. */
export const TABLET_MIN_SIDE = 600;

/**
 * Phones stay upright. The app itself may turn (app.json), because a tablet held in landscape would otherwise be
 * letterboxed into a narrow portrait window, with the mission's main button cut off.
 */
export function usePhonePortrait() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const { width, height } = Dimensions.get('screen');
    if (Math.min(width, height) >= TABLET_MIN_SIDE) return;
    // A phone that refuses the lock turns with the searcher, and every screen still scrolls.
    lockAsync(OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
}
