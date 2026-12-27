import {
  changedProfileFields,
  SUGGESTED_PROFILE_FIELDS,
  type AdoptedProfileValues,
  type MissionProfileField,
  type MissionProfileValues,
  type SuggestedProfileField,
} from '@trace/domain';
import { MissionProfile, PointGeometry, type TimelineEvent, type UpdateMissionDetailsBody } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import type { Actor } from '../../auth/auth.plugin';
import type { Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { missions } from '../../db/schema';
import { notFound } from '../../errors';
import { recordEvent } from '../timeline/timeline.service';

const profileColumns = {
  lpbCategory: missions.lpbCategory,
  terrainType: missions.terrainType,
  mobility: missions.mobility,
  destination: missions.destination,
  destinationPosition: asGeoJson(missions.destinationPosition),
  travelDirection: missions.travelDirection,
};

/** The columns a profile is stored in: the destination position is a point, the profile holds it as longitude and latitude. */
export function profileRow(profile: MissionProfileValues) {
  const { destinationPosition, ...rest } = profile;
  return {
    ...rest,
    destinationPosition: destinationPosition
      ? PointGeometry.parse({ type: 'Point', coordinates: destinationPosition })
      : null,
  };
}

/** The stored profile of the (locked) mission. */
async function storedProfile(tx: Tx, missionId: string): Promise<MissionProfileValues> {
  const [row] = await tx.select(profileColumns).from(missions).where(eq(missions.id, missionId));
  if (!row) throw notFound('Mission');
  return MissionProfile.parse({
    ...row,
    destinationPosition: row.destinationPosition
      ? PointGeometry.parse(JSON.parse(row.destinationPosition)).coordinates
      : null,
  });
}

/** The changed values that came from a suggestion; absent when none did. */
function adoptedValues(
  profile: MissionProfileValues,
  changed: readonly MissionProfileField[],
  fromSuggestion: readonly SuggestedProfileField[],
): { adopted?: AdoptedProfileValues } {
  const taken = SUGGESTED_PROFILE_FIELDS.filter((field) => changed.includes(field) && fromSuggestion.includes(field));
  const adopted = Object.fromEntries(taken.flatMap((field) => (profile[field] ? [[field, profile[field]]] : [])));
  return Object.keys(adopted).length ? { adopted } : {};
}

/**
 * Stores the behavioural profile (UC-C21) inside the caller's transaction, with the mission locked. A change is
 * recorded on the Timeline as `mission.profile_changed`, which starts the probability map's calculation (UC-S05);
 * nothing is recorded when no value differs. Returns the recorded event, or null.
 */
export async function saveProfile(
  tx: Tx,
  input: {
    missionId: string;
    actor: Actor;
    name: string;
    profile: UpdateMissionDetailsBody['missingPerson']['profile'];
    fromSuggestion: readonly SuggestedProfileField[];
  },
): Promise<TimelineEvent | null> {
  const { missionId, actor, name, fromSuggestion } = input;
  const profile = MissionProfile.parse(input.profile);
  const fields = changedProfileFields(await storedProfile(tx, missionId), profile);
  if (fields.length === 0) return null;
  await tx.update(missions).set(profileRow(profile)).where(eq(missions.id, missionId));
  return recordEvent(tx, {
    missionId,
    actor,
    type: 'mission.profile_changed',
    subject: { kind: 'mission', id: missionId, label: name },
    details: { fields, ...adoptedValues(profile, fields, fromSuggestion) },
  });
}
