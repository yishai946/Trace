import { radius, size, spacing, typography } from '@trace/design';
import { useState } from 'react';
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

/** Lower than this, the notice at the top of the map and a column of three buttons would not both fit. */
const COLUMN_MIN_HEIGHT = size.touchTarget * 3 + size.controlHTile * 2;

/**
 * The buttons over the map in one column at its end side (#1145): the searcher's own position, the whole area and the
 * map's sources. On a short map they stand in a row at its foot, so the notice at the top never covers them.
 */
export function MapControls({ onCenterOnMe, onShowArea, locating, locateError, onAttribution }: MapControlsProps) {
  const { color, shadow } = useTheme().theme;
  const [height, setHeight] = useState<number | null>(null);
  const short = height !== null && height < COLUMN_MIN_HEIGHT;
  const box = { backgroundColor: color.surface, boxShadow: shadow.shadowPanel };
  const status = locating ? 'מאתר אותך…' : locateError;
  return (
    <View
      testID="map-controls"
      style={styles.area}
      pointerEvents="box-none"
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      {status ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[typography.fieldMeta, styles.status, box, { color: locating ? color.inkSecondary : color.danger }]}
        >
          {status}
        </Text>
      ) : null}
      <View style={[styles.buttons, short && styles.row, box]}>
        <MapControlButton label="מרכז אליי" icon="locate" onPress={onCenterOnMe} />
        {onShowArea ? <MapControlButton label="חזור לפוליגון" icon="map" onPress={onShowArea} /> : null}
        {onAttribution ? <MapControlButton label="מקורות המפה" icon="info" onPress={onAttribution} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: spacing.space3,
    padding: spacing.space5,
    // Clear of the bell at the start side.
    paddingStart: size.touchTarget + spacing.space5 * 2,
  },
  buttons: { borderRadius: radius.radiusLg, padding: spacing.space1, gap: spacing.space1 },
  row: { flexDirection: 'row' },
  status: { flexShrink: 1, borderRadius: radius.radiusMd, padding: spacing.space3, overflow: 'hidden' },
});
