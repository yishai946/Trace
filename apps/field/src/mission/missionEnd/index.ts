import { STOP_REASON_LABELS } from '@trace/domain';
import type { Mission } from '@trace/schemas';

/** How the commander ended the mission: located (UC-C16), or stopped with the reason told to the searcher (UC-C17). */
export type MissionEnd = { kind: 'located' } | { kind: 'stopped'; reason: string | null } | null;

export function missionEnd(mission: Pick<Mission, 'status' | 'stopped'> | undefined): MissionEnd {
  if (mission?.status === 'ended_located') return { kind: 'located' };
  if (mission?.status !== 'ended_stopped') return null;
  return { kind: 'stopped', reason: mission.stopped ? STOP_REASON_LABELS[mission.stopped.reason] : null };
}
