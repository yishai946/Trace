import { spacing, stroke } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { loadMapLibre } from '../../../map/provider';
import { useTheme } from '../../../theme';
import { useHasHeading } from './useHasHeading';

const mapLibre = loadMapLibre();
const useCurrentPosition = mapLibre?.useCurrentPosition ?? (() => undefined);

/**
 * The searcher's own dot, with a triangle for the way the phone faces when it has a compass. The map's own dot is
 * drawn under every marker, so a second dot, as a marker above the others, keeps it in sight next to them (#744).
 */
export function UserDot() {
  const hasHeading = useHasHeading();
  const position = useCurrentPosition();
  const { color } = useTheme().theme;
  if (!mapLibre) return null;
  return (
    <>
      <mapLibre.NativeUserLocation mode={hasHeading ? 'heading' : 'default'} />
      {position ? (
        <mapLibre.Marker id="me" lngLat={[position.coords.longitude, position.coords.latitude]} style={styles.above}>
          <View style={[styles.dot, { backgroundColor: color.accent, borderColor: color.surface }]} />
        </mapLibre.Marker>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // Above every marker: on iOS a marker without one is stacked at about 90 less its latitude.
  above: { zIndex: 1000 },
  dot: {
    width: spacing.space6,
    height: spacing.space6,
    borderRadius: spacing.space6 / 2,
    borderWidth: stroke.strokeStrong,
  },
});
