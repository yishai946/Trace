import { radius, spacing, typography } from '@trace/design';
import { formatLatLng } from '@trace/geo';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import type { CurrentFix } from '../../location/useCurrentFix';
import { formatTime } from '../../mission/missionArea';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { Icon } from '../Icon';

const MISSING = {
  off: 'אין מיקום GPS. יש להפעיל את שירותי המיקום בטלפון כדי לשלוח.',
  denied: 'אין הרשאת מיקום. יש לאשר לאפליקציה גישה למיקום כדי לשלוח.',
  'no-fix': 'לא נמצא מיקום GPS. כדאי לצאת לשטח פתוח ולנסות שוב.',
} as const;

/**
 * Where and when the report is sent from, taken by the phone (Fm08 `.tcx-card`, UC-F09 step 3). A report needs a
 * position, so while there is none the card says why.
 */
export function ReportLocation({
  state,
  fix,
  polygonName,
  reason,
  onRetry,
}: {
  state: 'locating' | 'ready' | 'unavailable';
  fix: CurrentFix | null;
  polygonName: string | null;
  /** Why there is no position. */
  reason?: 'denied' | 'off' | 'no-fix';
  /** Looks for the position again, keeping what was typed. */
  onRetry?: () => void;
}) {
  const { color } = useTheme().theme;
  const meta =
    state === 'ready' && fix
      ? `${ltr(formatLatLng(fix.position))}, ${ltr(formatTime(new Date(fix.at).toISOString()))}`
      : state === 'locating'
        ? 'מאתר מיקום…'
        : MISSING[reason ?? 'off'];
  return (
    <View style={[styles.card, { backgroundColor: color.surfaceSunken, borderColor: color.border }]}>
      <Icon name="reports" large color={state === 'unavailable' ? color.warning : color.inkSecondary} />
      <View style={styles.text}>
        <Text style={[typography.title, { color: color.ink }]}>מיקום ושעה אוטומטיים</Text>
        <Text style={[typography.meta, { color: state === 'unavailable' ? color.warning : color.inkMuted }]}>
          {meta}
        </Text>
      </View>
      {polygonName ? <Badge label={polygonName} tone="accent" /> : null}
      {state === 'unavailable' && onRetry ? <Button label="נסה שוב" variant="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    paddingVertical: spacing.space5,
    paddingHorizontal: spacing.space6,
    borderWidth: 1,
    borderRadius: radius.radiusLg,
  },
  text: { flex: 1 },
});
