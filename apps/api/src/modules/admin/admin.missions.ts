import { isMissionEnded } from '@trace/domain';
import type { AdminCreateMissionBody, AdminMissionRef } from '@trace/schemas';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { missions, users } from '../../db/schema';
import { missionEnded, notACommander, notFound } from '../../errors';
import { lockMission } from '../lockMission';
import { openMission, setMissionPhoto } from '../missions/missions.service';
import type { ServiceDeps } from '../serviceDeps';

/** The mission as an admin may see it: what makes it findable, and none of the missing person's details (decision 120). */
const refOf = (mission: {
  id: string;
  name: string;
  status: AdminMissionRef['status'];
  joinCode: string;
  commanderId: string;
}): AdminMissionRef => ({
  id: mission.id,
  name: mission.name,
  status: mission.status,
  joinCode: mission.joinCode,
  commanderId: mission.commanderId,
});

async function requireCommander(db: Db, userId: string) {
  const [account] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, 'commander')));
  if (!account) throw notACommander();
}

/** UC-C02: an admin opens a mission and gives it to a commander. The mission starts active, with a join code. */
export async function createMissionForAdmin(
  deps: ServiceDeps,
  adminId: string,
  { commanderId, ...body }: AdminCreateMissionBody,
): Promise<AdminMissionRef> {
  await requireCommander(deps.db, commanderId);
  const mission = await openMission(deps, { ...body, commanderId, createdBy: adminId });
  return refOf({ ...mission, commanderId });
}

/**
 * The photo of the missing person, sent with the mission's creation (UC-C02). An admin may only send it for a mission
 * they created, and gets nothing back: they do not read the photo again (decision 120).
 */
export async function setPhotoForAdmin(deps: ServiceDeps, adminId: string, missionId: string, data: Buffer) {
  const [mission] = await deps.db
    .select({ createdBy: missions.createdBy })
    .from(missions)
    .where(eq(missions.id, missionId));
  if (mission?.createdBy !== adminId) throw notFound('Mission');
  await setMissionPhoto(deps, missionId, data);
}

/** An admin hands a mission that has not ended to another commander; the previous one loses access at once (decision 122). */
export async function replaceCommander(
  { db, realtime, log }: ServiceDeps,
  adminId: string,
  missionId: string,
  commanderId: string,
): Promise<AdminMissionRef> {
  await requireCommander(db, commanderId);
  const previous = await db.transaction(async (tx) => {
    await lockMission(tx, missionId, {
      allowed: (status) => !isMissionEnded(status),
      refusal: () => missionEnded('The commander of an ended mission cannot be changed'),
    });
    const [before] = await tx
      .select({ commanderId: missions.commanderId })
      .from(missions)
      .where(eq(missions.id, missionId));
    await tx.update(missions).set({ commanderId, updatedAt: new Date() }).where(eq(missions.id, missionId));
    return before?.commanderId;
  });
  log.info({ adminId, missionId, from: previous, to: commanderId }, 'An admin changed the commander of a mission');
  if (previous && previous !== commanderId) await realtime.removeCommander(missionId, previous);
  const [mission] = await db.select().from(missions).where(eq(missions.id, missionId));
  if (!mission) throw notFound('Mission');
  return refOf(mission);
}
