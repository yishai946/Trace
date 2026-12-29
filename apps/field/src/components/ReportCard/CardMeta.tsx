import { spacing, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatDistance, type ReportItem } from '../../reports/reportItems';
import { useTheme } from '../../theme';
import { CallsignChip } from '../CallsignChip';

interface CardMetaProps {
  item: ReportItem;
  /** The badge for a report that is still waiting to be sent. */
  waiting: ReactNode;
}

/** The last line of a card: when, then that it is mine and whether it was sent, or who sent it and how far. */
export function CardMeta({ item, waiting }: CardMetaProps) {
  const { color } = useTheme().theme;
  const ink = [typography.fieldMeta, styles.time, { color: color.inkMuted }];
  return (
    <View style={styles.row}>
      <Text style={ink}>{item.time}</Text>
      {item.mine ? (
        <>
          <Text style={ink}>{item.pending ? '· שלך' : '· שלך, נשלח'}</Text>
          {item.pending ? waiting : null}
        </>
      ) : (
        <>
          {item.callsign !== null ? <CallsignChip callsign={item.callsign} /> : null}
          <Text style={ink}>{item.name}</Text>
          {item.distanceMeters !== null ? <Text style={ink}>{`· ${formatDistance(item.distanceMeters)}`}</Text> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.space3 },
  time: { fontVariant: ['tabular-nums'] },
});
