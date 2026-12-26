import type { SuggestedProfileField } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import type { Actor } from '../../auth/auth.plugin';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent } from '../timeline/timeline.service';

/** Records on the Timeline that a profile was suggested (UC-C22): which fields, never the text or the name. */
export async function recordSuggestion(
  { db, realtime }: ServiceDeps,
  { mission, actor, fields }: { mission: Mission; actor: Actor; fields: SuggestedProfileField[] },
): Promise<void> {
  const event = await db.transaction((tx) =>
    recordEvent(tx, {
      missionId: mission.id,
      actor,
      type: 'mission.profile_suggested',
      subject: { kind: 'mission', id: mission.id, label: mission.name },
      details: { fields },
    }),
  );
  realtime.publish({ type: 'timeline.recorded', missionId: mission.id, event });
}
