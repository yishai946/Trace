import { typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { formatDateTime } from '../../mission/missionArea';
import { useTheme } from '../../theme';
import { timeAgo } from '../../timeAgo';
import { useNow } from '../../timeAgo/useNow';
import { Card } from '../Card';

const MINUTE_MS = 60_000;

/** A moment with how long ago it was, which is what tells the searcher how far the person may be. */
export function TimeCard({ label, at, action }: { label: string; at: string; action?: ReactNode }) {
  const { color } = useTheme().theme;
  const now = useNow(MINUTE_MS);
  return (
    <View style={styles.fill}>
      <Card>
        <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{label}</Text>
        <Text style={[typography.fieldTitle, { color: color.ink }]}>{timeAgo(Date.parse(at), now)}</Text>
        <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{ltr(formatDateTime(at))}</Text>
        {action}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
