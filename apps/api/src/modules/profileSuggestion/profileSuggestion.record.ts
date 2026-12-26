import { canEditMissionDetails, type SuggestedProfileField } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import type { Actor } from '../../auth/auth.plugin';
import { missionEnded } from '../../errors';
import { lockMission } from '../lockMission';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent } from '../timeline/timeline.service';

/** Records on the Timeline that a profile was suggested (UC-C22): which fields, never the text or the name. */
export async function recordSuggestion(
  { db, realtime }: ServiceDeps,
  { mission, actor, fields }: { mission: Mission; actor: Actor; fields: SuggestedProfileField[] },
): Promise<void> {
  const event = await db.transaction(async (tx) => {
    // The service that suggests takes seconds: the mission may have ended meanwhile, and its Timeline is closed.
    await lockMission(tx, mission.id, {
      allowed: canEditMissionDetails,
      refusal: () => missionEnded('An ended mission gets no suggestion'),
    });
    return recordEvent(tx, {
      missionId: mission.id,
      actor,
      type: 'mission.profile_suggested',
      subject: { kind: 'mission', id: mission.id, label: mission.name },
      details: { fields },
    });
  });
  realtime.publish({ type: 'timeline.recorded', missionId: mission.id, event });
}
