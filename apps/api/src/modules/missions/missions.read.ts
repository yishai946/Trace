import type { Mission } from '@trace/schemas';
import { MissionProfile, MissionStopReason, PointGeometry } from '@trace/schemas';
import { desc, eq, inArray, type SQL } from 'drizzle-orm';
import type { Actor } from '../../auth/auth.plugin';
import type { Db } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missionPhotos, missions, participations, users } from '../../db/schema';
import { notFound } from '../../errors';
import { missionPhotoKey } from '../../storage';
import { isoOrNull } from '../isoOrNull';
import type { ServiceDeps } from '../serviceDeps';

const missionColumns = {
  id: missions.id,
  name: missions.name,
  status: missions.status,
  joinCode: missions.joinCode,
  commanderName: users.name,
  commanderPhone: users.phoneNumber,
  missingPersonName: missions.missingPersonName,
  missingPersonAge: missions.missingPersonAge,
  disappearedAt: missions.disappearedAt,
  description: missions.description,
  additionalInfo: missions.additionalInfo,
  lpbCategory: missions.lpbCategory,
  terrainType: missions.terrainType,
  mobility: missions.mobility,
  destination: missions.destination,
  destinationPosition: asGeoJson(missions.destinationPosition),
  travelDirection: missions.travelDirection,
  rallyPoint: asGeoJson(missions.rallyPoint),
  locatedPosition: asGeoJson(missions.locatedPosition),
  locatedAt: missions.locatedAt,
  locatedNote: missions.locatedNote,
  endedAt: missions.endedAt,
  stopReason: missions.stopReason,
  stopNote: missions.stopNote,
  photoUpdatedAt: missionPhotos.updatedAt,
  createdAt: missions.createdAt,
  updatedAt: missions.updatedAt,
};

const selectMissions = (db: Db) =>
  db
    .select(missionColumns)
    .from(missions)
    .innerJoin(users, eq(users.id, missions.commanderId))
    .leftJoin(missionPhotos, eq(missionPhotos.missionId, missions.id));
type MissionRow = Awaited<ReturnType<typeof selectMissions>>[number];
interface LkpRow {
  missionId: string;
  position: string;
  observedAt: Date;
}

/** The photo's address, with its version so a replaced photo is not served from a cache. */
const photoUrl = (missionId: string, updatedAt: Date) => `/api/missions/${missionId}/photo?v=${updatedAt.getTime()}`;

function toMission(row: MissionRow, lkp: LkpRow | undefined): Mission {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    joinCode: row.joinCode,
    commander: { name: row.commanderName, phoneNumber: row.commanderPhone },
    missingPerson: {
      name: row.missingPersonName,
      age: row.missingPersonAge,
      disappearedAt: isoOrNull(row.disappearedAt),
      description: row.description,
      additionalInfo: row.additionalInfo,
      profile: toProfile(row),
      photoUrl: row.photoUpdatedAt ? photoUrl(row.id, row.photoUpdatedAt) : null,
    },
    rallyPoint: PointGeometry.parse(JSON.parse(row.rallyPoint)),
    lkp: lkp
      ? { position: PointGeometry.parse(JSON.parse(lkp.position)), observedAt: lkp.observedAt.toISOString() }
      : null,
    located: toLocated(row),
    stopped: toStopped(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The behavioural profile as stored. The columns are checked against the lists when written, and again here. */
function toProfile(row: MissionRow): Mission['missingPerson']['profile'] {
  return MissionProfile.parse({
    lpbCategory: row.lpbCategory,
    terrainType: row.terrainType,
    mobility: row.mobility,
    destination: row.destination,
    destinationPosition: row.destinationPosition
      ? PointGeometry.parse(JSON.parse(row.destinationPosition)).coordinates
      : null,
    travelDirection: row.travelDirection,
  });
}

/** Where and when the missing person was located, for a mission that ended as located (UC-C16). */
function toLocated(row: MissionRow): Mission['located'] {
  if (!row.locatedPosition || !row.locatedAt || !row.endedAt) return null;
  return {
    position: PointGeometry.parse(JSON.parse(row.locatedPosition)),
    locatedAt: row.locatedAt.toISOString(),
    note: row.locatedNote,
    endedAt: row.endedAt.toISOString(),
  };
}

/** Why the search was stopped, for a mission that ended as stopped (UC-C17). */
function toStopped(row: MissionRow): Mission['stopped'] {
  const reason = MissionStopReason.safeParse(row.stopReason);
  if (!reason.success || !row.endedAt) return null;
  return { reason: reason.data, note: row.stopNote, endedAt: row.endedAt.toISOString() };
}

/** The current LKP of each mission: its newest point. */
async function currentLkps(db: Db, missionIds: string[]): Promise<Map<string, LkpRow>> {
  if (missionIds.length === 0) return new Map();
  const rows = await db
    .selectDistinctOn([lkpPoints.missionId], {
      missionId: lkpPoints.missionId,
      position: asGeoJson(lkpPoints.position),
      observedAt: lkpPoints.observedAt,
    })
    .from(lkpPoints)
    .where(inArray(lkpPoints.missionId, missionIds))
    .orderBy(lkpPoints.missionId, desc(lkpPoints.createdAt));
  return new Map(rows.map((row) => [row.missionId, row]));
}

/**
 * A commander's own missions, or the missions a searcher takes part in, newest first. A searcher's also say where they
 * stand in each, so the ones they left show in their history.
 */
export async function listMissions(db: Db, actor: Actor): Promise<Mission[]> {
  if (actor.role === 'commander') return readMissions(db, eq(missions.commanderId, actor.userId));
  if (!actor.searcherId) return [];
  const own = await db
    .select({ missionId: participations.missionId, status: participations.status })
    .from(participations)
    .where(eq(participations.searcherId, actor.searcherId));
  const statuses = new Map(own.map((row) => [row.missionId, row.status]));
  const rows = await readMissions(db, inArray(missions.id, [...statuses.keys()]));
  return rows.map((mission) => ({ ...mission, myParticipationStatus: statuses.get(mission.id) }));
}

async function readMissions(db: Db, where: SQL): Promise<Mission[]> {
  const rows = await selectMissions(db).where(where).orderBy(desc(missions.createdAt));
  const lkps = await currentLkps(
    db,
    rows.map((r) => r.id),
  );
  return rows.map((row) => toMission(row, lkps.get(row.id)));
}

export async function getMission(db: Db, id: string): Promise<Mission> {
  const [[row], lkps] = await Promise.all([selectMissions(db).where(eq(missions.id, id)), currentLkps(db, [id])]);
  if (!row) throw notFound('Mission');
  return toMission(row, lkps.get(id));
}

export interface MissionPhoto {
  contentType: string;
  data: Buffer;
  updatedAt: Date;
}

export async function getMissionPhoto(
  { db, photos }: Pick<ServiceDeps, 'db' | 'photos'>,
  missionId: string,
): Promise<MissionPhoto> {
  const [row] = await db
    .select({ updatedAt: missionPhotos.updatedAt })
    .from(missionPhotos)
    .where(eq(missionPhotos.missionId, missionId));
  const photo = row && (await photos.get(missionPhotoKey(missionId, row.updatedAt)));
  if (!row || !photo) throw notFound('Photo');
  return { ...photo, updatedAt: row.updatedAt };
}
