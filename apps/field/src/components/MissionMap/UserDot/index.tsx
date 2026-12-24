import { loadMapLibre } from '../../../map/provider';
import { useHasHeading } from './useHasHeading';

const mapLibre = loadMapLibre();

/** The searcher's own dot, with a triangle for the way the phone faces when it has a compass. */
export function UserDot() {
  const hasHeading = useHasHeading();
  if (!mapLibre) return null;
  return <mapLibre.NativeUserLocation mode={hasHeading ? 'heading' : 'default'} />;
}
