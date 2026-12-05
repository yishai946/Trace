import type { SeenIds, SeenKind } from '@trace/schemas';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { commanderSeen } from '../../db/schema';

/** The ids of one kind the commander dealt with in a mission. */
export async function seenInMission(
  db: Db,
  { userId, missionId, kind }: { userId: string; missionId: string; kind: SeenKind },
): Promise<SeenIds> {
  const rows = await db
    .select({ id: commanderSeen.itemId })
    .from(commanderSeen)
    .where(and(eq(commanderSeen.userId, userId), eq(commanderSeen.missionId, missionId), eq(commanderSeen.kind, kind)));
  return { ids: rows.map((row) => row.id) };
}

/** The SOS the commander acknowledged, in all their missions: the window for an SOS elsewhere asks about it. */
export async function acknowledgedSos(db: Db, userId: string): Promise<SeenIds> {
  const rows = await db
    .select({ id: commanderSeen.itemId })
    .from(commanderSeen)
    .where(and(eq(commanderSeen.userId, userId), eq(commanderSeen.kind, 'sos_ack')));
  return { ids: rows.map((row) => row.id) };
}

/** Marks ids as dealt with. One already marked stays as it is, so sending it again is harmless. */
export async function markSeen(
  db: Db,
  { userId, missionId, kind, ids }: { userId: string; missionId: string; kind: SeenKind; ids: string[] },
): Promise<void> {
  await db
    .insert(commanderSeen)
    .values(ids.map((itemId) => ({ userId, missionId, kind, itemId })))
    .onConflictDoNothing();
}
