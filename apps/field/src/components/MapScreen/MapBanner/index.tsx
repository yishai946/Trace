import { radius, size, spacing, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiBaseUrl } from '../../../api';
import { useConnectivity } from '../../../connectivity';
import { mapStatus } from '../../../mission/mapStatus';
import { mapWarning } from '../../../mission/mapWarning';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { useSosAvailable } from '../../../navigation/useSosAvailable';
import { useSession } from '../../../state/session';
import { useTheme } from '../../../theme';
import { useRouteReminder } from '../../../tracking/routeDeviation';
import { Button } from '../../Button';

interface MapBannerProps {
  /** The mission's polygons query, which the map cannot show without. */
  polygons: { isError: boolean; isFetching: boolean; data: unknown; refetch: () => unknown; notUpToDate: boolean };
  /** A "הנעדר אותר" report is waiting to be sent. */
  locatedWaiting: boolean;
  /** The commander ended the mission: the missing person was located (UC-C16). */
  missionLocated: boolean;
  /** The stop reason when the commander stopped the mission (UC-C17), otherwise null. */
  missionStopped: string | null;
  /** The commander paused the mission (UC-C15). */
  missionPaused: boolean;
}

type Notice = { text: string; action: ReactNode };

/** What stops the map from showing (no server, signed out, loading, failed), or else a warning over it. */
export function MapBanner({ polygons, locatedWaiting, missionLocated, missionStopped, missionPaused }: MapBannerProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const { color } = theme;
  const signedIn = useSession((s) => !!s.token);
  const missionId = useSession((s) => s.missionId);
  const gpsLost = useSession((s) => s.gpsAvailable === false);
  const outsidePolygon = useSession((s) => s.outsidePolygon);
  const offline = useConnectivity((s) => s.online === false);
  const sosShown = useSosAvailable();
  // Only while tracking: after the activity ends the last reading says nothing.
  const batteryLevel = useSession((s) => (s.tracking ? s.batteryLevel : null));
  // Only while Searching: a pause or a move ends the walk along the route.
  const searching = useSession((s) => s.participation?.taskStatus === 'searching');
  const offRoute = useRouteReminder((s) => s.reminder === 'showing') && searching;
  const dismissReminder = useRouteReminder((s) => s.dismiss);
  const kind = mapStatus({
    apiConfigured: !!apiBaseUrl,
    signedIn,
    missionId,
    isError: polygons.isError,
    isFetching: polygons.isFetching,
    hasData: !!polygons.data,
  });
  const actions: Record<NonNullable<typeof kind>, Notice> = {
    'no-api': { text: 'כתובת השרת לא מוגדרת: חסר EXPO_PUBLIC_API_URL', action: null },
    'signed-out': {
      text: 'לא בוצעה כניסה לחשבון',
      action: <Button label="כניסה" onPress={() => router.replace(routes.login)} />,
    },
    'no-mission': {
      text: 'לא בוצעה הצטרפות למסע',
      action: <Button label="הצטרף למסע" onPress={() => openScreen(router, routes.join)} />,
    },
    loading: { text: 'טוען את אזור המסע…', action: null },
    error: {
      text: 'לא ניתן לטעון את אזור המסע',
      action: <Button label="נסה שוב" onPress={() => polygons.refetch()} />,
    },
  };
  const status = kind ? actions[kind] : null;
  // The warnings show when nothing more urgent does.
  const banner =
    status ??
    mapWarning({
      gpsLost,
      locatedWaiting,
      notUpToDate: polygons.notUpToDate,
      offline,
      batteryLevel,
      outsidePolygon,
      missionLocated,
      missionStopped,
      missionPaused,
      offRoute,
    });
  if (!banner) return null;
  const dismissible = 'dismissible' in banner && !!banner.dismissible;
  const action = dismissible ? <Button label="הבנתי" onPress={dismissReminder} /> : banner.action;
  return (
    // The map screen already starts under the status bar, so the banner adds no inset of its own.
    <View style={[styles.top, sosShown && styles.besideSos]} pointerEvents="box-none">
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.banner,
          {
            backgroundColor: color.surface,
            // Leaving the polygon (UC-S04), a lost GPS (decision 42), a low battery, no connection and an unsent "הנעדר אותר" report are warnings; the other notices, and the gentle reminder to keep to the scan route (#606), are neutral.
            borderColor: status || dismissible ? color.border : color.warning,
            boxShadow: theme.shadow.shadowPanel,
          },
        ]}
      >
        <Text style={[typography.body, styles.bannerText, { color: color.ink }]}>{banner.text}</Text>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, start: 0, end: 0, padding: spacing.space6 },
  // The SOS circle sits at the start side of the top: the banner begins after it.
  besideSos: { paddingStart: spacing.space6 + size.controlHLg + spacing.space4 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    paddingVertical: spacing.space4,
    paddingHorizontal: spacing.space6,
    borderRadius: radius.radiusXl,
    borderWidth: 1,
  },
  bannerText: { flex: 1 },
});
