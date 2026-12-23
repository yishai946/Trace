import { radius, spacing, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { formatDateTime } from '../../mission/missionArea';
import type { FieldNotification } from '../../notifications/center';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Icon, type IconName } from '../Icon';

const ICONS: Record<FieldNotification['kind'], IconName> = {
  sos: 'sos',
  message: 'messages',
  assignment: 'mission',
  boundary: 'map',
  lkp: 'map',
  details: 'alert',
  mission: 'flag',
};

/**
 * One notification: what happened, when, and a press that marks it read and opens the screen it is about. An unread
 * one has the word "חדשה" and a stronger border, never color alone.
 */
export function NotificationRow({
  notification,
  read,
  onOpen,
}: {
  notification: FieldNotification;
  read: boolean;
  onOpen: (notification: FieldNotification) => void;
}) {
  const { color } = useTheme().theme;
  const { kind, title, text, occurredAt } = notification;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${read ? '' : 'חדשה, '}${title}: ${text}, ${ltr(formatDateTime(occurredAt))}`}
      onPress={() => onOpen(notification)}
      style={[styles.row, { backgroundColor: color.surface, borderColor: read ? color.border : color.borderStrong }]}
    >
      <Icon name={ICONS[kind]} color={read ? color.inkMuted : color.ink} large />
      <View style={styles.body}>
        <Text style={[read ? typography.body : typography.bodyStrong, { color: color.ink }]}>{title}</Text>
        <Text style={[typography.meta, { color: color.inkSecondary }]}>{text}</Text>
        <Text style={[typography.meta, { color: color.inkMuted }]}>{ltr(formatDateTime(occurredAt))}</Text>
      </View>
      {read ? null : <Badge label="חדשה" tone="accent" dot />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.space5,
    padding: spacing.space6,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
  body: { flex: 1, gap: spacing.space2 },
});
