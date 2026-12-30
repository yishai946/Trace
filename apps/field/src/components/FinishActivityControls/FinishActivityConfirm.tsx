import { spacing, typography } from '@trace/design';
import { rallyPointAdvice } from '@trace/domain';
import { distanceMeters, type LngLat } from '@trace/geo';
import { StyleSheet, Text } from 'react-native';
import { useCurrentFix } from '../../location/useCurrentFix';
import { distanceLabel } from '../../reports/reportItems';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Card } from '../Card';
import { FullScreenDialog } from '../FullScreenDialog';
import { Screen } from '../Screen';
import { SosButton } from '../SosButton';

const UNKNOWN = 'לא הצלחנו לקבוע את מיקומך. מומלץ להגיע לנקודת הכינוס לפני הסיום.';
const far = (meters: number) => `אתה ${distanceLabel(meters)} מנקודת הכינוס. מומלץ להגיע אליה לפני הסיום.`;

export interface FinishActivityConfirmProps {
  rallyPoint: LngLat | null;
  onConfirm?: () => void;
  onCancel: () => void;
  /** "חזרה למסע" also leaves the screen underneath for the mission; the back button only closes the confirmation. */
  onBackToMission?: () => void;
  pending: boolean;
  /** Why the last finish failed; shown inside the dialog, which covers the screen behind it. */
  error?: string | null;
}

/**
 * The confirmation of "סיימתי פעילות" (UC-F15). It takes the phone's position once, only to warn when the searcher is
 * far from the Rally Point (decision 30); the warning never blocks, and without a position the button still works.
 */
export function FinishActivityConfirm({
  rallyPoint,
  onConfirm,
  onCancel,
  onBackToMission,
  pending,
  error = null,
}: FinishActivityConfirmProps) {
  const { color } = useTheme().theme;
  const { state, fix } = useCurrentFix({ prompt: false });
  const meters = fix && rallyPoint ? distanceMeters(fix.position, rallyPoint) : null;
  // The position is still being taken: no warning yet, so a near searcher never sees one flash by.
  const advice = state === 'locating' ? 'near' : rallyPointAdvice(meters);
  const warning = advice === 'near' ? null : advice === 'far' && meters !== null ? far(meters) : UNKNOWN;
  return (
    <FullScreenDialog onRequestClose={onCancel} accessibilityViewIsModal aria-label="סיום פעילות">
      <Screen
        title="סיום פעילות"
        leading={<Button label="חזרה" icon="back" variant="ghost" disabled={pending} onPress={onCancel} />}
        action={<SosButton onOpen={onCancel} />}
        onOpenSos={onCancel}
        // Staying is the main action; leaving is outlined, so a tap by habit does not end the activity.
        footer={
          <>
            <Button
              label="חזרה למסע"
              variant="primary"
              size="xl"
              block
              disabled={pending}
              onPress={() => {
                onCancel();
                onBackToMission?.();
              }}
            />
            <Button
              label="סיים פעילות"
              variant="dangerOutline"
              size="xl"
              block
              disabled={!onConfirm || pending}
              onPress={onConfirm}
            />
          </>
        }
      >
        <Text accessibilityRole="header" style={[typography.fieldHeading, { color: color.ink }]}>
          לסיים פעילות ולצאת מהשטח?
        </Text>
        {warning ? (
          <Card tone="warn" accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text style={[typography.fieldBody, styles.warning, { color: color.ink }]}>{warning}</Text>
          </Card>
        ) : null}
        <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>
          מעקב המיקום ייפסק ולא תיחשב מחפש פעיל. מה שאספת נשמר, ואפשר להצטרף שוב למסע פעיל.
        </Text>
        {error ? (
          <Text accessibilityRole="alert" style={[typography.fieldMeta, { color: color.dangerInk }]}>
            {error}
          </Text>
        ) : null}
      </Screen>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({ warning: { marginVertical: spacing.space2 } });
