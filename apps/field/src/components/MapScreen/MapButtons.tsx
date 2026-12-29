import { radius, spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useTheme } from '../../theme';
import { Button } from '../Button';

interface MapButtonsProps {
  /** How many reports the polygon has, or null while it is not known. */
  polygonReports: number | null;
  /** The searcher has a polygon, so its reports can be opened. */
  assigned: boolean;
}

/** What floats over the map: the polygon's reports at the foot. */
export function MapButtons({ polygonReports, assigned }: MapButtonsProps) {
  const router = useRouter();
  const { color } = useTheme().theme;
  const box = { backgroundColor: color.surface, borderRadius: radius.radiusMd };
  const countLabel = polygonReports === null ? 'דיווחים בפוליגון' : `דיווחים בפוליגון, ${polygonReports}`;
  return (
    <>
      {assigned ? (
        <View style={styles.reports} pointerEvents="box-none">
          <View style={[styles.reportsBox, box]}>
            <Button
              label="דיווחים בפוליגון"
              accessibilityLabel={countLabel}
              variant="ghost"
              icon="reports"
              badge={polygonReports === null ? undefined : String(polygonReports)}
              onPress={() => openScreen(router, routes.reports)}
            />
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // Fm06: at the start side, at the foot of the map whatever the sheet's height.
  reports: { position: 'absolute', start: spacing.space6, bottom: spacing.space6 },
  reportsBox: { alignSelf: 'flex-start' },
});
