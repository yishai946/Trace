import { spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { Button } from '../Button';
import { TimeCard } from './TimeCard';

interface PersonTimesProps {
  disappearedAt: string | null;
  lastSeenAt: string | null;
  /** Opens the map at the last known point; absent while there is no map to show it on. */
  onShowOnMap?: () => void;
}

/** When the person disappeared and when they were last seen, side by side. */
export function PersonTimes({ disappearedAt, lastSeenAt, onShowOnMap }: PersonTimesProps) {
  if (!disappearedAt && !lastSeenAt) return null;
  const show = onShowOnMap ? <Button label="הצג במפה" size="sm" block onPress={onShowOnMap} /> : null;
  return (
    <View style={styles.times}>
      {disappearedAt ? <TimeCard label="נעלם" at={disappearedAt} /> : null}
      {lastSeenAt ? <TimeCard label="נראה לאחרונה" at={lastSeenAt} action={show} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ times: { flexDirection: 'row', gap: spacing.space4 } });
