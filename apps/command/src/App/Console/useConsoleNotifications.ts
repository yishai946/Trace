import { openNotificationTarget } from '../../notifications/openNotificationTarget';
import type { AppNotification } from '../../notifications/types';
import { useNotificationCenter } from '../../notifications/useNotificationCenter';
import type { ConsoleNav } from './useConsoleNav';

/** The open mission's notifications, and what opening one does: it is read, and the console goes to what it is about. */
export function useConsoleNotifications(missionId: string | undefined, nav: ConsoleNav) {
  // On the notifications page itself, a popup would repeat what is listed there.
  const center = useNotificationCenter(missionId, { popups: nav.view !== 'notifications' });
  return {
    ...center,
    open: (notification: AppNotification) => {
      center.markRead(notification.id);
      openNotificationTarget(nav, notification.target);
    },
    openPage: () => {
      center.closePopups();
      nav.openNotifications();
    },
    pageOpen: nav.view === 'notifications',
  };
}

export type ConsoleNotifications = ReturnType<typeof useConsoleNotifications>;
