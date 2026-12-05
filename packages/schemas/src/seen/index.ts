import { SEEN_KINDS } from '@trace/domain';
import { z } from 'zod';

export const SeenKind = z.enum(SEEN_KINDS).meta({ id: 'SeenKind' });

/** The most ids one request marks. */
export const MARK_SEEN_MAX_IDS = 500;

/** POST /api/missions/:missionId/seen: ids the commander has seen (reports, sightings) or acknowledged (SOS). */
export const MarkSeenBody = z
  .object({ kind: SeenKind, ids: z.array(z.uuid()).min(1).max(MARK_SEEN_MAX_IDS) })
  .meta({ id: 'MarkSeenBody' });

/** GET /api/missions/:missionId/seen: which kind to list, `seen` unless given. */
export const SeenKindQuery = z.object({ kind: SeenKind.default('seen') });

/** The ids a commander has already dealt with. */
export const SeenIds = z.object({ ids: z.array(z.uuid()) }).meta({ id: 'SeenIds' });

export type SeenKind = z.infer<typeof SeenKind>;
export type MarkSeenBody = z.infer<typeof MarkSeenBody>;
export type SeenIds = z.infer<typeof SeenIds>;
