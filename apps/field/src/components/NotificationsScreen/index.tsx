import { spacing, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { goBackOr, openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { unreadCount, useNotificationCenter, type FieldNotification } from '../../notifications/center';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Screen } from '../Screen';
import { NotificationRow } from './NotificationRow';

/**
 * The searcher's notifications of the mission, newest first, each leading to what it is about; one button marks them
 * all read. Opened from the bell over the mission screens.
 */
export function NotificationsScreen() {
  const router = useRouter();
  const { color } = useTheme().theme;
  const items = useNotificationCenter((s) => s.items);
  const read = useNotificationCenter((s) => s.read);
  const unread = useNotificationCenter(unreadCount);
  const { markRead, markAllRead } = useNotificationCenter.getState();
  const readIds = new Set(read);

  const open = (notification: FieldNotification) => {
    markRead(notification.id);
    if (notification.href) openScreen(router, notification.href);
  };

  return (
    <Screen title="התראות" leading={<Button label="סגור" icon="close" onPress={() => goBackOr(router, routes.map)} />}>
      <View style={styles.toolbar}>
        <Text role="status" style={[typography.meta, styles.status, { color: color.inkSecondary }]}>
          {unread > 0 ? `${unread} שלא נקראו` : 'הכל נקרא'}
        </Text>
        <Button label="סמן הכל כנקרא" disabled={unread === 0} onPress={markAllRead} />
      </View>
      {items.length === 0 ? (
        <Text style={[typography.body, { color: color.inkMuted }]}>אין התראות במסע הזה עדיין.</Text>
      ) : (
        <View role="list" accessibilityLabel="רשימת התראות" style={styles.list}>
          {items.map((notification) => (
            <View key={notification.id} role="listitem">
              <NotificationRow notification={notification} read={readIds.has(notification.id)} onOpen={open} />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  status: { flex: 1 },
  list: { gap: spacing.space4 },
});
