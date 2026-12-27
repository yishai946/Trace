import { z } from 'zod';
import { CreateMissionBody, MissionStatus } from './missions';

/** GET /api/admin/me: the signed-in admin (מנהל כוח). */
export const AdminMe = z.object({ id: z.string(), name: z.string(), email: z.string() }).meta({ id: 'AdminMe' });
export type AdminMe = z.infer<typeof AdminMe>;

/**
 * POST /api/admin/missions (UC-C02): the details of a new mission and the commander who will run it. The photo is sent
 * separately (`PUT /api/admin/missions/:missionId/photo`).
 */
export const AdminCreateMissionBody = CreateMissionBody.extend({ commanderId: z.uuid() });
export type AdminCreateMissionBody = z.infer<typeof AdminCreateMissionBody>;

export const AdminMissionParams = z.object({ missionId: z.uuid() });

/**
 * What an admin gets back for a mission they create or hand to another commander. It carries none of the missing
 * person's details (decision 120): the admin typed them once and does not read them again.
 */
export const AdminMissionRef = z
  .object({
    id: z.string(),
    name: z.string(),
    status: MissionStatus,
    joinCode: z.string(),
    commanderId: z.string(),
  })
  .meta({ id: 'AdminMissionRef' });
export type AdminMissionRef = z.infer<typeof AdminMissionRef>;

/** PUT /api/admin/missions/:missionId/commander: the commander who takes the mission over. */
export const ReplaceCommanderBody = z.object({ commanderId: z.uuid() });
export type ReplaceCommanderBody = z.infer<typeof ReplaceCommanderBody>;

/** POST /api/admin/commanders (UC-C31): a new commander account with the first password the admin hands over (decision 123). */
export const CreateCommanderBody = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(254),
  password: z.string().min(12, 'Use a password of at least 12 characters').max(200),
});
export type CreateCommanderBody = z.infer<typeof CreateCommanderBody>;

/** A commander as the admin picks them when assigning a mission. */
export const AdminCommander = z
  .object({ id: z.string(), name: z.string(), email: z.string(), activeMissions: z.number().int().min(0) })
  .meta({ id: 'AdminCommander' });
export type AdminCommander = z.infer<typeof AdminCommander>;
export const AdminCommanderList = z.array(AdminCommander).meta({ id: 'AdminCommanderList' });
