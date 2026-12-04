import { create } from 'zustand';
import type { FieldAlert } from '../../alerts';

/** The newest this many notifications are kept for the mission. */
export const MAX_NOTIFICATIONS = 100;

/** One entry of the notifications page: what happened in the mission, and the screen it leads to. */
export interface FieldNotification {
  /** Stable per event, so the same event arriving twice is one notification. */
  id: string;
  kind: FieldAlert['kind'] | 'assignment' | 'mission';
  title: string;
  text: string;
  /** The screen the notification opens, or null when there is nothing more to see. */
  href: FieldAlert['href'];
  occurredAt: string;
}

interface CenterState {
  /** Newest first. */
  items: FieldNotification[];
  /** The ids the searcher has read. */
  read: string[];
  add: (notification: FieldNotification) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  /** Drops what was announced about a mission. */
  clearMission: () => void;
}

/**
 * The searcher's notifications of the open mission, raised by its realtime events (UC-C12, UC-C14, UC-C09): newest
 * first, at most 100, each id once. Kept in memory only, like the alerts: each is about now, and whatever it announces
 * is also on its own screen.
 */
export const useNotificationCenter = create<CenterState>()((set) => ({
  items: [],
  read: [],
  add: (notification) =>
    set((s) => {
      if (s.items.some((n) => n.id === notification.id)) return s;
      const items = [notification, ...s.items].slice(0, MAX_NOTIFICATIONS);
      const kept = new Set(items.map((n) => n.id));
      return { items, read: s.read.filter((id) => kept.has(id)) };
    }),
  markRead: (id) => set((s) => (s.read.includes(id) ? s : { read: [...s.read, id] })),
  markAllRead: () => set((s) => ({ read: s.items.map((n) => n.id) })),
  clearMission: () => set({ items: [], read: [] }),
}));

export function unreadCount(state: Pick<CenterState, 'items' | 'read'>): number {
  const read = new Set(state.read);
  return state.items.filter((n) => !read.has(n.id)).length;
}
