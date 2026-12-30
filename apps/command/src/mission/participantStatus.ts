import type { Participant } from '@trace/schemas';

/**
 * Whether the searcher is searching right now. Only then does the phone track the position, so only then are its
 * connectivity, GPS and battery worth showing or warning about (a searcher outside a search is not "offline").
 */
export function isSearching(p: Pick<Participant, 'status' | 'taskStatus'>): boolean {
  return p.status !== 'available' && p.status !== 'ended' && p.taskStatus === 'searching';
}

export const STATUS_IDS = ['searching', 'available', 'assigned', 'paused', 'finished', 'ended'] as const;
export type StatusId = (typeof STATUS_IDS)[number];

/**
 * The searcher's state in words, as in wireframe Cd08. "Finished" is the search task, still assigned to the polygon
 * until the commander decides (UC-F08, decision 100).
 */
export const STATUS_LABEL: Record<StatusId, string> = {
  searching: 'בחיפוש',
  available: 'זמין',
  assigned: 'משובץ',
  paused: 'מושהה',
  finished: 'סיים חיפוש',
  ended: 'סיים',
};

export function statusOf(p: Pick<Participant, 'status' | 'taskStatus'>): StatusId {
  if (p.status === 'available' || p.status === 'ended') return p.status;
  return p.taskStatus === null || p.taskStatus === 'ready' ? 'assigned' : p.taskStatus;
}

export const statusLabel = (p: Pick<Participant, 'status' | 'taskStatus'>) => STATUS_LABEL[statusOf(p)];

/** When the searcher's phone was last heard from: its newest report, or its last position. */
export const lastReportAt = (p: Pick<Participant, 'lastUpdateAt' | 'positionAt'>) => p.lastUpdateAt ?? p.positionAt;

/** The GPS state the phone last reported; null when it never sent a position nor lost GPS. */
export function lastGpsState(p: Pick<Participant, 'gpsUnavailableSince' | 'positionAt'>): 'lost' | 'ok' | null {
  if (p.gpsUnavailableSince) return 'lost';
  return p.positionAt ? 'ok' : null;
}

/** A search that started and did not finish: taking the searcher off the polygon ends it. */
export const hasActiveSearch = ({ taskStatus }: Participant) => taskStatus === 'searching' || taskStatus === 'paused';

/** An assigned searcher who is offline cannot be moved: they would not learn of it (decision 86). */
export const isUnmovable = (p: Pick<Participant, 'status' | 'offline'>) => p.status === 'assigned' && p.offline;
