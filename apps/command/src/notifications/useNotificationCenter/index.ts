import type { MissionEvent } from '@trace/schemas';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notificationFromEvent, resolvedNotificationId } from '../notificationFromEvent';
import { loadNotes, saveNotes, type StoredNotes } from '../notificationStorage';
import type { AppNotification } from '../types';

/** The newest this many notifications are kept per mission. */
export const MAX_NOTIFICATIONS = 100;

interface MissionNotes extends StoredNotes {
  /** The ids whose popup is showing. Not kept: a popup is for the moment. */
  toasted: string[];
}

export type NotificationItem = AppNotification & { read: boolean; resolved: boolean };

/** The notification no longer applies: it is read, its popup is gone, and it stays listed as handled. */
function settle(notes: MissionNotes, id: string): MissionNotes {
  if (!notes.items.some((n) => n.id === id) || notes.resolved.includes(id)) return notes;
  return {
    ...notes,
    read: notes.read.includes(id) ? notes.read : [...notes.read, id],
    resolved: [...notes.resolved, id],
    toasted: notes.toasted.filter((t) => t !== id),
  };
}

const start = (missionId: string): MissionNotes => ({ ...loadNotes(missionId), toasted: [] });

/**
 * The commander's notifications of the open mission, raised by its realtime events: newest first, at most 100, each
 * id once, the unread count, and the popups to show. `popups: false` (the commander is on the notifications page)
 * raises no popup; `closePopups` closes the ones showing. The list and the read marks are kept for the session when the browser allows.
 */
export function useNotificationCenter(missionId: string | undefined, { popups }: { popups: boolean }) {
  const [byMission, setByMission] = useState<Record<string, MissionNotes>>({});
  const popupsRef = useRef(popups);
  const initial = useMemo(() => (missionId ? start(missionId) : null), [missionId]);
  const current = (missionId ? byMission[missionId] : undefined) ?? initial;

  useEffect(() => {
    popupsRef.current = popups;
  }, [popups]);

  const update = useCallback(
    (change: (notes: MissionNotes) => MissionNotes) => {
      if (!missionId) return;
      setByMission((all) => {
        const before = all[missionId] ?? start(missionId);
        const after = change(before);
        return after === before ? all : { ...all, [missionId]: after };
      });
    },
    [missionId],
  );

  const onEvent = useCallback(
    (event: MissionEvent) => {
      if (event.missionId !== missionId) return;
      const settled = resolvedNotificationId(event);
      if (settled) {
        update((notes) => settle(notes, settled));
        return;
      }
      const notification = notificationFromEvent(event, new Date().toISOString());
      if (!notification) return;
      update((notes) => {
        if (notes.items.some((n) => n.id === notification.id)) return notes;
        const items = [notification, ...notes.items].slice(0, MAX_NOTIFICATIONS);
        const kept = new Set(items.map((n) => n.id));
        return {
          items,
          read: notes.read.filter((id) => kept.has(id)),
          resolved: notes.resolved.filter((id) => kept.has(id)),
          // An SOS already has its blocking window and its alert (UC-C14): a popup would say it a third time.
          toasted: [
            ...(popupsRef.current && notification.kind !== 'sos' ? [notification.id] : []),
            ...notes.toasted,
          ].filter((id) => kept.has(id)),
        };
      });
    },
    [missionId, update],
  );

  const saved = missionId ? byMission[missionId] : undefined;
  useEffect(() => {
    if (missionId && saved) saveNotes(missionId, { items: saved.items, read: saved.read, resolved: saved.resolved });
  }, [missionId, saved]);

  const markRead = useCallback(
    (id: string) =>
      update((notes) =>
        notes.read.includes(id)
          ? notes
          : { ...notes, read: [...notes.read, id], toasted: notes.toasted.filter((t) => t !== id) },
      ),
    [update],
  );
  const markAllRead = useCallback(
    () => update((notes) => ({ ...notes, read: notes.items.map((n) => n.id), toasted: [] })),
    [update],
  );
  const closePopups = useCallback(
    () => update((notes) => (notes.toasted.length === 0 ? notes : { ...notes, toasted: [] })),
    [update],
  );
  const dismissPopup = useCallback(
    (id: string) => update((notes) => ({ ...notes, toasted: notes.toasted.filter((t) => t !== id) })),
    [update],
  );

  const settleAll = useCallback((ids: string[]) => update((notes) => ids.reduce(settle, notes)), [update]);

  const read = new Set(current?.read);
  const resolved = new Set(current?.resolved);
  const notifications: NotificationItem[] = (current?.items ?? []).map((n) => ({
    ...n,
    read: read.has(n.id),
    resolved: resolved.has(n.id),
  }));
  const toasted = new Set(current?.toasted);
  return {
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    popups: notifications.filter((n) => toasted.has(n.id)),
    onEvent,
    markRead,
    markAllRead,
    dismissPopup,
    closePopups,
    settleAll,
  };
}

export type NotificationCenter = ReturnType<typeof useNotificationCenter>;
