import type { NotificationToastProps } from '../NotificationToast';

/** What the phone mission screen shows of the notifications: the bell in the top bar, and the popups. */
export interface PhoneNotifications {
  unreadCount: number;
  onOpenPage: () => void;
  popups: Omit<NotificationToastProps, 'compact'>;
}

/** What the top bar's bell needs; missing, no bell. */
export const barNotifications = (n: PhoneNotifications | undefined) =>
  n && { unreadCount: n.unreadCount, onOpen: n.onOpenPage };
