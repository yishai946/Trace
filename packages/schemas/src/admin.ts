import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from './auth';
import { PointGeometry } from './geo';
import { IsoDateTime } from './datetime';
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

/** A password an admin types for a commander. Spaces alone would pass the length check, so they are refused. */
const AdminSetPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, 'Use a password of at least 12 characters')
  .max(200)
  .refine((password) => password.trim().length > 0, 'A password cannot be only spaces');

/** POST /api/admin/commanders (UC-C31): a new commander account with the first password the admin hands over (decision 123). */
export const CreateCommanderBody = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(254),
  password: AdminSetPassword,
});
export type CreateCommanderBody = z.infer<typeof CreateCommanderBody>;

/** PUT /api/admin/commanders/:commanderId/password: the new password an admin hands a commander who forgot theirs. */
export const ResetCommanderPasswordBody = z.object({
  password: AdminSetPassword,
});
export type ResetCommanderPasswordBody = z.infer<typeof ResetCommanderPasswordBody>;
export const AdminCommanderParams = z.object({ commanderId: z.uuid() });

/** A commander as the admin picks them when assigning a mission. */
export const AdminCommander = z
  .object({ id: z.string(), name: z.string(), email: z.string(), activeMissions: z.number().int().min(0) })
  .meta({ id: 'AdminCommander' });
export type AdminCommander = z.infer<typeof AdminCommander>;
export const AdminCommanderList = z.array(AdminCommander).meta({ id: 'AdminCommanderList' });
/** How a mission that ended ended (UC-C16, UC-C17); null while it goes on. */
export const MissionOutcome = z.enum(['located', 'stopped']).meta({ id: 'MissionOutcome' });

/**
 * One mission in the admin's list (UC-C30, decision 120). It holds no name, age, description or photo of the missing
 * person, no searcher and no report or message: only what the admin needs to follow the mission.
 */
export const AdminMissionItem = z
  .object({
    id: z.string(),
    name: z.string(),
    status: MissionStatus,
    outcome: MissionOutcome.nullable(),
    commander: z.object({ id: z.string(), name: z.string() }),
    createdAt: IsoDateTime,
    endedAt: IsoDateTime.nullable(),
    searcherCount: z.number().int().min(0),
    /** Percent, or null while no polygon has one. */
    coverage: z.number().nullable(),
    lastKnownPoint: z.object({ position: PointGeometry, observedAt: IsoDateTime }).nullable(),
  })
  .meta({ id: 'AdminMissionItem' });
export type AdminMissionItem = z.infer<typeof AdminMissionItem>;

/** GET /api/admin/missions: filters and paging. `from` and `to` bound the day the mission was opened. */
export const AdminMissionsQuery = z.object({
  status: MissionStatus.optional(),
  commanderId: z.uuid().optional(),
  from: IsoDateTime.optional(),
  to: IsoDateTime.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminMissionsQuery = z.infer<typeof AdminMissionsQuery>;

export const AdminMissionPage = z
  .object({ items: z.array(AdminMissionItem), total: z.number().int().min(0) })
  .meta({ id: 'AdminMissionPage' });
export type AdminMissionPage = z.infer<typeof AdminMissionPage>;
/** GET /api/admin/stats: the missions opened between `from` and `to` (both optional). */
export const AdminStatsQuery = z.object({ from: IsoDateTime.optional(), to: IsoDateTime.optional() });
export type AdminStatsQuery = z.infer<typeof AdminStatsQuery>;

/** UC-C30: the summary numbers. No names, positions or messages: counts and averages only (decision 121). */
export const AdminStats = z
  .object({
    total: z.number().int().min(0),
    byStatus: z.object({
      active: z.number().int().min(0),
      paused: z.number().int().min(0),
      ended_located: z.number().int().min(0),
      ended_stopped: z.number().int().min(0),
    }),
    averageDurationMinutes: z.number().nullable(),
    averageSearchers: z.number().nullable(),
    averageCoverage: z.number().nullable(),
    sosAlerts: z.number().int().min(0),
    categories: z.array(z.object({ category: z.string().nullable(), count: z.number().int().min(1) })),
  })
  .meta({ id: 'AdminStats' });
export type AdminStats = z.infer<typeof AdminStats>;
