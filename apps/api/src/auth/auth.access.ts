import { MissionParams } from '@trace/schemas';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { Db } from '../db';
import { missions, participations } from '../db/schema';
import { forbidden, notFound } from '../errors';
import { actorOf, searcherOf, type Actor } from './auth.plugin';

/** Route guard: only commanders may call the route (permission matrix, spec §7). */
export async function commandersOnly(request: FastifyRequest) {
  if (actorOf(request).role !== 'commander') throw forbidden();
}

/** Route guard: only searchers with a profile may call the route. */
export async function searchersOnly(request: FastifyRequest) {
  searcherOf(request);
}

/** Route guard: any searcher session, with or without a profile yet (their own profile, UC-F01). */
export async function searcherSessionsOnly(request: FastifyRequest) {
  if (actorOf(request).role !== 'searcher') throw forbidden();
}

/**
 * Who may call a route under /missions/:missionId.
 * - `commander`: only the mission's own commander (create or edit polygons, list searchers' positions).
 * - `member`: its commander or a searcher who takes part in it, now or before (read the mission and its map).
 */
export type MissionAccess = 'commander' | 'member';

/**
 * Whether `actor` may act on the mission. A mission the user has no part in throws 404, so its existence is not
 * revealed; a searcher in the mission asking for a commander action gets 403.
 */
export async function checkMissionAccess(db: Db, actor: Actor, missionId: string, access: MissionAccess) {
  // One query for the mission and the searcher's part in it: this guards nearly every request.
  const searcherId = actor.role === 'searcher' ? actor.searcherId : null;
  const [mission] = await db
    .select({ commanderId: missions.commanderId, participationId: participations.id })
    .from(missions)
    .leftJoin(
      participations,
      and(
        eq(participations.missionId, missions.id),
        searcherId ? eq(participations.searcherId, searcherId) : sql`false`,
      ),
    )
    .where(eq(missions.id, missionId));
  if (!mission) throw notFound('Mission');

  if (actor.role === 'commander') {
    if (mission.commanderId !== actor.userId) throw notFound('Mission');
    return;
  }

  if (mission.participationId === null) throw notFound('Mission');
  if (access === 'commander') throw forbidden();
}

/** Route guard for /missions/:missionId routes, by the rules of `checkMissionAccess`. */
export function missionAccess(db: Db, access: MissionAccess) {
  return async (request: FastifyRequest) => {
    const { missionId } = MissionParams.parse(request.params);
    await checkMissionAccess(db, actorOf(request), missionId, access);
  };
}
