import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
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
