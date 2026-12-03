import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Button } from '../Button';

interface MapControlsProps {
  onCenterOnMe: () => void;
  /** Null while the map has no polygon to return to. */
  onShowArea: (() => void) | null;
  /** Why the phone could not be located, or null. */
  locateError: string | null;
}

/** Buttons over the map's end side: back to the searcher's own position, and back to the whole area (Fm06). */
export function MapControls({ onCenterOnMe, onShowArea, locateError }: MapControlsProps) {
  const { theme } = useTheme();
  return (
    <View style={styles.controls} pointerEvents="box-none">
      <View style={[styles.box, { backgroundColor: theme.color.surface, boxShadow: theme.shadow.shadowPanel }]}>
        <Button label="מרכז אליי" variant="ghost" icon="sighting" onPress={onCenterOnMe} />
        {onShowArea ? <Button label="חזור לפוליגון" variant="ghost" icon="map" onPress={onShowArea} /> : null}
        {locateError ? (
          <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: theme.color.danger }]}>
            {locateError}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Beside the middle of the map at the end side: clear of the banners above and the reports button below.
  controls: { position: 'absolute', end: spacing.space6, top: '35%', alignItems: 'flex-end' },
  box: { borderRadius: spacing.space6, padding: spacing.space2, gap: spacing.space1 },
});
