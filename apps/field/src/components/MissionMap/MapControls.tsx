import { radius, size, spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { MapControlButton } from './MapControlButton';

interface MapControlsProps {
  onCenterOnMe: () => void;
  /** Null while the map has no polygon to return to. */
  onShowArea: (() => void) | null;
  /** The phone is looking for the searcher. */
  locating?: boolean;
  /** Why the phone could not be located, or null. */
  locateError: string | null;
  /** Opens the map's sources. Without it (no native map) there is no button for them. */
  onAttribution?: () => void;
}

/** Buttons over the map's end side: the searcher's own position, the whole area, and the map's sources (Fm06). */
export function MapControls({ onCenterOnMe, onShowArea, locating, locateError, onAttribution }: MapControlsProps) {
  const { theme } = useTheme();
  const box = { backgroundColor: theme.color.surface, boxShadow: theme.shadow.shadowPanel };
  const status = locating ? 'מאתר אותך…' : locateError;
  return (
    <>
      <View style={styles.controls} pointerEvents="box-none">
        {status ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[
              typography.caption,
              styles.status,
              box,
              { color: locating ? theme.color.inkSecondary : theme.color.danger },
            ]}
          >
            {status}
          </Text>
        ) : null}
        <View style={[styles.column, box]}>
          <MapControlButton label="מרכז אליי" icon="locate" onPress={onCenterOnMe} />
          {onShowArea ? <MapControlButton label="חזור לפוליגון" icon="map" onPress={onShowArea} /> : null}
        </View>
      </View>
      {/* Apart from the column, which with a third button would not fit a short map under the banner. */}
      {onAttribution ? (
        <View style={[styles.sources, styles.column, box]}>
          <MapControlButton label="מקורות המפה" icon="info" onPress={onAttribution} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // At the end side, above the notification bell, so neither covers the other.
  controls: {
    position: 'absolute',
    end: spacing.space6,
    bottom: size.controlHLg + spacing.space6 * 2,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: spacing.space3,
  },
  // At the start side, above the reports button.
  sources: { position: 'absolute', start: spacing.space6, bottom: size.controlHLg + spacing.space6 * 2 },
  column: { borderRadius: radius.radiusLg, padding: spacing.space1, gap: spacing.space1 },
  status: { borderRadius: radius.radiusMd, padding: spacing.space3, overflow: 'hidden' },
});
