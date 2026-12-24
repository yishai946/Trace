import { create } from 'zustand';
import type { routes } from '../navigation/routes';

/** What an in-app alert is about; the order of the list is the order they were raised, newest first. */
export interface FieldAlert {
  /** One alert per id: raising the same id again replaces it, e.g. the SOS of one sender or the battery. */
  id: string;
  kind: 'sos' | 'details' | 'message' | 'lkp' | 'boundary';
  title: string;
  text: string;
  /** The screen the alert opens, or null when there is nothing more to see. */
  href: typeof routes.sos | typeof routes.missingPerson | typeof routes.messages | typeof routes.map | null;
}

interface AlertsState {
  alerts: FieldAlert[];
  /** True while the messages screen is the one in front: the messages are already on it, so no pop-up is raised. */
  messagesOpen: boolean;
  setMessagesOpen: (open: boolean) => void;
  raise: (alert: FieldAlert) => void;
  dismiss: (id: string) => void;
  /** Drops every alert of one kind, e.g. the messages once the searcher opened the messages screen. */
  dismissKind: (kind: FieldAlert['kind']) => void;
  /** Drops the alerts that say exactly this, once it no longer holds. */
  dismissText: (text: string) => void;
  /** Drops what was announced about a mission. */
  clearMission: () => void;
  /** Drops everything but the SOS of other searchers, once the searcher left the field. */
  keepSosOnly: () => void;
}

/**
 * The alerts shown over the mission screens while the app is open: an SOS sent to the searcher, a change of the
 * missing person's details, a message from the commander, a new LKP and a change of the searcher's own polygon
 * boundary (UC-C14, UC-C03, UC-C12; the low battery warns on the map, UC-S04). Kept in memory only:
 * an alert is about now, and whatever it announces is also on its own screen. Not persisted.
 */
export const useAlerts = create<AlertsState>()((set) => ({
  alerts: [],
  messagesOpen: false,
  setMessagesOpen: (messagesOpen) => set({ messagesOpen }),
  raise: (alert) =>
    set((s) =>
      alert.kind === 'message' && s.messagesOpen
        ? s
        : { alerts: [alert, ...s.alerts.filter((a) => a.id !== alert.id)] },
    ),
  dismiss: (id) => set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),
  dismissKind: (kind) => set((s) => ({ alerts: s.alerts.filter((a) => a.kind !== kind) })),
  dismissText: (text) => set((s) => ({ alerts: s.alerts.filter((a) => a.text !== text) })),
  clearMission: () => set({ alerts: [] }),
  keepSosOnly: () => set((s) => ({ alerts: s.alerts.filter((a) => a.kind === 'sos') })),
}));
