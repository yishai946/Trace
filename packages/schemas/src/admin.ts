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
