import { spacing, typography } from '@trace/design';
import { formatLatLng } from '@trace/geo';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import type { CurrentFix } from '../../location/useCurrentFix';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';

const MISSING = {
  off: 'אין מיקום GPS. יש להפעיל את שירותי המיקום בטלפון כדי לשלוח.',
  denied: 'אין הרשאת מיקום. יש לאשר לאפליקציה גישה למיקום כדי לשלוח.',
  'no-fix': 'לא נמצא מיקום GPS. כדאי לצאת לשטח פתוח ולנסות שוב.',
} as const;

/**
 * Where the report is sent from, taken by the phone (UC-F09 step 3); the time is attached too. A report needs a
 * position, so while there is none the line says why.
 */
export function ReportLocation({
  state,
  fix,
  reason,
  onRetry,
}: {
  state: 'locating' | 'ready' | 'unavailable';
  fix: CurrentFix | null;
  /** Why there is no position. */
  reason?: 'denied' | 'off' | 'no-fix';
  /** Looks for the position again, keeping what was typed. */
  onRetry?: () => void;
}) {
  const { color } = useTheme().theme;
  const warn = state === 'unavailable';
  const meta =
    state === 'ready' && fix
      ? [ltr(formatLatLng(fix.position)), fix.accuracy === null ? null : `דיוק ${Math.round(fix.accuracy)} מ׳`]
          .filter(Boolean)
          .join(', ')
      : state === 'locating'
        ? 'מאתר מיקום…'
        : MISSING[reason ?? 'off'];
  return (
    <View style={styles.line}>
      <Icon name="locate" large color={warn ? color.warning : color.inkSecondary} />
      <Text style={[typography.fieldMeta, styles.text, { color: warn ? color.warning : color.inkSecondary }]}>
        {meta}
      </Text>
      {warn && onRetry ? <Button label="נסה שוב" variant="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  text: { flex: 1 },
});
