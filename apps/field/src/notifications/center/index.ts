import { create } from 'zustand';
import type { MissionStatus } from '@trace/schemas';
import type { FieldAlert } from '../../alerts';

/** Every kind of notification: the alerts' kinds and what the commander did to the searcher or the mission. */
export const NOTIFICATION_KINDS = ['sos', 'details', 'message', 'lkp', 'boundary', 'assignment', 'mission'] as const;

/** The newest this many notifications are kept for the mission. */
export const MAX_NOTIFICATIONS = 100;

/** One entry of the notifications page: what happened in the mission, and the screen it leads to. */
export interface FieldNotification {
  /** Stable per event, so the same event arriving twice is one notification. */
  id: string;
  kind: (typeof NOTIFICATION_KINDS)[number];
  title: string;
  text: string;
  /** The screen the notification opens, or null when there is nothing more to see. */
  href: FieldAlert['href'];
  occurredAt: string;
}

/** What the phone last knew of the mission, to tell what changed while it was away (a pause, an end, a new LKP). */
export interface MissionBaseline {
  status: MissionStatus;
  /** The current LKP as JSON, or null when the mission has none. */
  lkp: string | null;
}

/** The boundary of the searcher's own polygon as the phone last knew it. */
export interface OwnBoundary {
  polygonId: string;
  /** The geometry as JSON. */
  geometry: string;
}

/** What is kept on the device between runs. */
export interface SavedCenter {
  items: FieldNotification[];
  read: string[];
  baseline: MissionBaseline | null;
  boundary?: OwnBoundary | null;
}

interface CenterState {
  /** Newest first. */
  items: FieldNotification[];
  /** The ids the searcher has read. */
  read: string[];
  add: (notification: FieldNotification) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  /** The notification of something now over (a closed SOS) is handled: read, if it is on the list. */
  handle: (id: string) => void;
  baseline: MissionBaseline | null;
  setBaseline: (baseline: MissionBaseline) => void;
  boundary: OwnBoundary | null;
  setBoundary: (boundary: OwnBoundary | null) => void;
  /** Puts back what was kept on the device, next to what was raised meanwhile. */
  restore: (saved: SavedCenter) => void;
  /** Drops what was announced about a mission. */
  clearMission: () => void;
}

/**
 * A pause or a resume reaches the phone as several events (the mission, the searcher's task, an alert), each with its
 * own id, and a notification must not be listed once per event: the same kind, title and text within this long is one.
 */
const SAME_EVENT_MS = 60_000;

/** Only state changes merge: two messages or two new LKPs with the same words are still two news. */
const MERGEABLE: ReadonlySet<FieldNotification['kind']> = new Set(['mission', 'assignment']);

function isSameEvent(a: FieldNotification, b: FieldNotification): boolean {
  if (!MERGEABLE.has(a.kind) || a.kind !== b.kind || a.title !== b.title || a.text !== b.text) return false;
  return Math.abs(Date.parse(a.occurredAt) - Date.parse(b.occurredAt)) < SAME_EVENT_MS;
}

function newestFirst(items: FieldNotification[]): FieldNotification[] {
  return [...items].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, MAX_NOTIFICATIONS);
}

/**
 * The searcher's notifications of the open mission, raised by its realtime events (UC-C12, UC-C14, UC-C09): newest
 * first, at most 100, each id once. They are kept on the device (see `../persistence`), so a restart does not lose them.
 */
export const useNotificationCenter = create<CenterState>()((set) => ({
  items: [],
  read: [],
  baseline: null,
  boundary: null,
  add: (notification) =>
    set((s) => {
      if (s.items.some((n) => n.id === notification.id)) return s;
      // Only the newest of its kind can be a copy: a pause after a resume is a new transition, not a repeat.
      const newestOfKind = s.items.find((n) => n.kind === notification.kind);
      if (newestOfKind && isSameEvent(newestOfKind, notification)) return s;
      const items = [notification, ...s.items].slice(0, MAX_NOTIFICATIONS);
      const kept = new Set(items.map((n) => n.id));
      return { items, read: s.read.filter((id) => kept.has(id)) };
    }),
  markRead: (id) => set((s) => (s.read.includes(id) ? s : { read: [...s.read, id] })),
  markAllRead: () => set((s) => ({ read: s.items.map((n) => n.id) })),
  handle: (id) =>
    set((s) => (s.read.includes(id) || !s.items.some((n) => n.id === id) ? s : { read: [...s.read, id] })),
  setBaseline: (baseline) => set({ baseline }),
  setBoundary: (boundary) => set({ boundary }),
  restore: (saved) =>
    set((s) => {
      const known = new Set(s.items.map((n) => n.id));
      const items = newestFirst([...s.items, ...saved.items.filter((n) => !known.has(n.id))]);
      const kept = new Set(items.map((n) => n.id));
      const read = [...new Set([...s.read, ...saved.read])].filter((id) => kept.has(id));
      return { items, read, baseline: s.baseline ?? saved.baseline, boundary: s.boundary ?? saved.boundary ?? null };
    }),
  clearMission: () => set({ items: [], read: [], baseline: null, boundary: null }),
}));

export function unreadCount(state: Pick<CenterState, 'items' | 'read'>): number {
  const read = new Set(state.read);
  return state.items.filter((n) => !read.has(n.id)).length;
}
