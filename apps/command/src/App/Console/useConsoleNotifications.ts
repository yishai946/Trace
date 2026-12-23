import { useEffect, useRef } from 'react';
import { openNotificationTarget } from '../../notifications/openNotificationTarget';
import type { AppNotification } from '../../notifications/types';
import { useNotificationCenter } from '../../notifications/useNotificationCenter';
import type { ConsoleNav } from './useConsoleNav';

/** The open mission's notifications, and what opening one does: it is read, and the console goes to what it is about. */
export function useConsoleNotifications(missionId: string | undefined, nav: ConsoleNav) {
  // On the notifications page itself, a popup would repeat what is listed there.
  const center = useNotificationCenter(missionId, { popups: nav.view !== 'notifications' });
  const openPage = () => {
    center.closePopups();
    nav.openNotifications();
  };
  const focusBell = useRef(false);
  const closePage = () => {
    focusBell.current = true;
    nav.closeNotifications();
  };
  // After the render: the phone's bell is back only with the mission screen.
  useEffect(() => {
    if (!focusBell.current || nav.view === 'notifications') return;
    focusBell.current = false;
    document.querySelector<HTMLElement>('[data-notification-bell]')?.focus();
  }, [nav.view]);
  const pageOpen = nav.view === 'notifications';
  const open = (notification: AppNotification) => {
    center.markRead(notification.id);
    openNotificationTarget(nav, notification.target);
  };
  return {
    ...center,
    open,
    /** What the notifications page needs, on the desktop and on the phone. */
    pageProps: {
      notifications: center.notifications,
      onOpen: open,
      onMarkAllRead: center.markAllRead,
      onClose: closePage,
    },
    openPage,
    /** The bell: a second press closes what the first opened. */
    togglePage: pageOpen ? closePage : openPage,
    pageOpen,
  };
}

export type ConsoleNotifications = ReturnType<typeof useConsoleNotifications>;
