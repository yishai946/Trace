import type { StartSearchBlockers } from '@trace/domain';
import { typography } from '@trace/design';
import { StyleSheet, Text } from 'react-native';
import type { useStartSearch } from '../../../../mission/useStartSearch';
import { useTheme } from '../../../../theme';
import { Button } from '../../../Button';
import { SheetError } from '../SheetError';
import { startHint } from './startHint';

interface StartSearchProps {
  start: ReturnType<typeof useStartSearch>;
  /** What still blocks the start; null until the phone says what it allows. */
  blockers: StartSearchBlockers | null;
  grant: (permission: StartSearchBlockers['missingPermissions'][number]) => Promise<void>;
}

/**
 * "התחל חיפוש" and what blocks it. Start Search is blocked until the essential package is saved on the phone (UC-F03,
 * decision 85) and the required permissions are granted (UC-F06, decision 73). While a permission is missing, granting it
 * is the main action and takes the first place, so it is on the screen also on a small phone.
 */
export function StartSearch({ start, blockers, grant }: StartSearchProps) {
  const { color } = useTheme().theme;
  const firstMissing = blockers?.missingPermissions[0];
  const hint = !blockers
    ? 'בודקים הרשאות…'
    : blockers.ready
      ? 'מעקב המיקום והמסלול מתחילים רק בלחיצה'
      : startHint(blockers);
  return (
    <>
      {firstMissing ? (
        <Button label="אשר הרשאה" variant="primary" size="xl" block onPress={() => void grant(firstMissing)} />
      ) : null}
      <Button
        label="התחל חיפוש"
        variant="primary"
        size={firstMissing ? 'lg' : 'xl'}
        block
        icon="play"
        disabled={!blockers?.ready || start.starting}
        onPress={start.start}
      />
      <Text
        accessibilityLiveRegion="polite"
        style={[typography.fieldMeta, styles.center, { color: color.inkSecondary }]}
      >
        {hint}
      </Text>
      <SheetError text={start.error} />
    </>
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
