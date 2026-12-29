import { spacing, typography } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { NOT_UP_TO_DATE } from '../../mission/mapWarning';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Card } from '../Card';
import { Notice } from '../Notice';
import { Screen } from '../Screen';
import { PersonHeader } from './PersonHeader';
import { TimeCard } from './TimeCard';

export interface MissingPersonDetailsProps {
  mission: Mission;
  /** The details are the copy saved on the phone and the server could not be reached (UC-F04). */
  notUpToDate?: boolean;
  /** "הצג במפה": opens the map at the last known point. */
  onShowOnMap: () => void;
  /** "תצפית בנעדר"; absent while the searcher has nothing to report from the field. */
  onReportSighting?: () => void;
}

/**
 * The "הנעדר" tab (#1139): everything the commander entered about the missing person, read-only for the searcher for
 * the whole mission (UC-F04, decision 33), with what to recognise them by first. What was left empty is not shown.
 */
export function MissingPersonDetails({
  mission,
  notUpToDate = false,
  onShowOnMap,
  onReportSighting,
}: MissingPersonDetailsProps) {
  const { color } = useTheme().theme;
  const { missingPerson: person, lkp } = mission;
  const { disappearedAt, description, additionalInfo } = person;
  const empty = person.age === null && !disappearedAt && !lkp && !description && !additionalInfo;
  const sighting = onReportSighting ? (
    <Button label="תצפית בנעדר" variant="primary" size="xl" block icon="sighting" onPress={onReportSighting} />
  ) : null;

  return (
    <Screen title="הנעדר" tabbed footer={sighting}>
      {notUpToDate ? (
        <Notice icon="wifiOff" tone="warn" live>
          {NOT_UP_TO_DATE}
        </Notice>
      ) : null}
      <PersonHeader person={person} fromPhone={notUpToDate} />
      {description ? (
        <Card tone="strong">
          <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>לזהות לפי</Text>
          <Text style={[typography.fieldTitle, { color: color.ink }]}>{description}</Text>
        </Card>
      ) : null}
      {disappearedAt || lkp ? (
        <View style={styles.times}>
          {disappearedAt ? <TimeCard label="נעלם" at={disappearedAt} /> : null}
          {lkp ? (
            <TimeCard
              label="נראה לאחרונה"
              at={lkp.observedAt}
              action={<Button label="הצג במפה" size="sm" block onPress={onShowOnMap} />}
            />
          ) : null}
        </View>
      ) : null}
      {additionalInfo ? (
        <Card>
          <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>מידע נוסף</Text>
          <Text style={[typography.fieldBody, { color: color.ink }]}>{additionalInfo}</Text>
        </Card>
      ) : null}
      {empty ? (
        <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>המנהל עוד לא הוסיף פרטים על הנעדר.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  times: { flexDirection: 'row', gap: spacing.space4 },
});
