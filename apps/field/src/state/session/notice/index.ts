import type { OwnParticipation } from '@trace/schemas';

/** What the searcher is told about their assignment, until they dismiss it or it stops being true (UC-F05, UC-C15). */
export interface AssignmentNotice {
  kind: 'assigned' | 'moved' | 'resumed' | 'ended';
  polygonId: string | null;
}

/**
 * The notice after the server's new answer. The end by the commander comes first (not one the searcher ended
 * themselves), then a new or other polygon, then a resumed search (the commander resumed a paused mission, so the task
 * is Ready again in the same polygon and the searcher presses Start Search once more, UC-C15). An older notice about
 * the assignment goes away once the task moved on from Ready or the searcher is no longer assigned.
 */
export function nextNotice({
  before,
  after,
  current,
  selfFinishing,
}: {
  before: OwnParticipation | null;
  after: OwnParticipation;
  current: AssignmentNotice | null;
  selfFinishing: boolean;
}): AssignmentNotice | null {
  if (after.status === 'ended' && before !== null && before.status !== 'ended') {
    return selfFinishing ? current : { kind: 'ended', polygonId: null };
  }
  if (after.status === 'assigned' && after.polygonId && after.polygonId !== before?.polygonId) {
    return { kind: before?.status === 'assigned' ? 'moved' : 'assigned', polygonId: after.polygonId };
  }
  if (after.status === 'assigned' && before?.taskStatus === 'paused' && after.taskStatus === 'ready') {
    return { kind: 'resumed', polygonId: after.polygonId };
  }
  const stale = after.status !== 'assigned' || (after.taskStatus !== null && after.taskStatus !== 'ready');
  return current && current.kind !== 'ended' && stale ? null : current;
}
