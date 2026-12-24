import { useWindowDimensions } from 'react-native';
import { TABLET_MIN_SIDE } from '../tablet';

/** A tablet held in landscape: room for the map with its sheet beside it rather than under it (#727). */
export function useWideWindow(): boolean {
  const { width, height } = useWindowDimensions();
  return width > height && height >= TABLET_MIN_SIDE;
}
