import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { outsideSearchers } from '../../mission/outsideSearchers';
import { safetyWarnings, type SafetyWarning } from '../../mission/safetyWarnings';
import type { MissionData } from './useMissionData';

/** The safety warnings that hold now for the open mission (UC-S04), most urgent first. */
export function missionWarnings(mission: Mission, data: MissionData): SafetyWarning[] {
  return safetyWarnings({
    events: data.timeline.data ?? [],
    participants: data.participants.data ?? [],
    polygons: data.polygons.data ?? [],
    missionEnded: isMissionEnded(mission.status),
  });
}

/** The searchers who are outside the polygon they are searching in now (UC-S04), for the searcher table. */
export function outsideIds(data: MissionData): Set<string> {
  return new Set(outsideSearchers(data.timeline.data ?? [], data.participants.data ?? []).map((s) => s.participantId));
}

/** The searchers with an active SOS in the open mission. */
export function activeSosIds(data: MissionData): Set<string> {
  return new Set((data.sos.data ?? []).filter((s) => s.status === 'active').map((s) => s.sender.participantId));
}
