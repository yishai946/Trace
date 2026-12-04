import { radius, size, spacing, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { unreadCount, useNotificationCenter } from '../../notifications/center';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

/** The bell of the mission screens: opens the notifications page and counts the ones not read yet. */
export function NotificationBell() {
  const router = useRouter();
  const { color } = useTheme().theme;
  const unread = useNotificationCenter(unreadCount);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `התראות, ${unread} שלא נקראו` : 'התראות'}
      onPress={() => openScreen(router, routes.notifications)}
      style={({ pressed }) => [styles.bell, { backgroundColor: pressed ? color.surfaceRaised : 'transparent' }]}
    >
      <Icon name="bell" color={color.inkSecondary} large />
      {unread > 0 ? (
        <View style={[styles.count, { backgroundColor: color.accent }]}>
          <Text style={[typography.caption, { color: color.surface }]}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: size.touchTarget,
    height: size.touchTarget,
    borderRadius: radius.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: spacing.space1,
    end: spacing.space1,
    minWidth: size.countBadge,
    height: size.countBadge,
    borderRadius: radius.radiusLg,
    paddingHorizontal: spacing.space2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
