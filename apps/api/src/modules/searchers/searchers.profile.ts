import { isSearcherProfileEmpty } from '@trace/domain';
import type { SaveSearcherFieldProfileBody, SearcherFieldProfile } from '@trace/schemas';
import { and, eq, ne } from 'drizzle-orm';
import type { Db } from '../../db';
import { participations, searcherProfiles } from '../../db/schema';
import { findParticipant, type ParticipantReadDeps } from '../participants/participants.read';
import type { ServiceDeps } from '../serviceDeps';

/** The columns of a stored profile, for a select that joins `searcher_profiles`. */
export const fieldProfileColumns = {
  fitness: searcherProfiles.fitness,
  experience: searcherProfiles.experience,
  skills: searcherProfiles.skills,
  equipment: searcherProfiles.equipment,
  organization: searcherProfiles.organization,
  links: searcherProfiles.links,
  note: searcherProfiles.note,
  updatedAt: searcherProfiles.updatedAt,
};

type StoredFieldProfile = Omit<SearcherFieldProfile, 'updatedAt'> & { updatedAt: Date };

const EMPTY: SearcherFieldProfile = {
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: null,
};

const toFieldProfile = ({ updatedAt, ...row }: StoredFieldProfile): SearcherFieldProfile => ({
  ...row,
  updatedAt: updatedAt.toISOString(),
});

/** The profile as the commander sees it in the searcher pool: null when there is none or nothing in it (UC-F18). */
export function commanderFieldProfile(row: StoredFieldProfile | null): SearcherFieldProfile | null {
  if (!row || isSearcherProfileEmpty(row)) return null;
  return toFieldProfile(row);
}

/** The searcher's own profile; empty with `updatedAt` null before they fill in anything. */
export async function getFieldProfile(db: Db, searcherId: string): Promise<SearcherFieldProfile> {
  const [row] = await db
    .select(fieldProfileColumns)
    .from(searcherProfiles)
    .where(eq(searcherProfiles.searcherId, searcherId));
  return row ? toFieldProfile(row) : EMPTY;
}

/**
 * Pushes the searcher's new profile to the commander of every mission they take part in now, so the searcher pool
 * shows it without a refresh (UC-F18 step 5). After a participation ended, its commander sees the change on the next read. The event goes to the commander and the searcher only (decision 32).
 */
async function publishProfileChange(deps: ParticipantReadDeps & Pick<ServiceDeps, 'realtime'>, searcherId: string) {
  const rows = await deps.db
    .select({ id: participations.id, missionId: participations.missionId })
    .from(participations)
    .where(and(eq(participations.searcherId, searcherId), ne(participations.status, 'ended')));
  for (const { id, missionId } of rows) {
    const participant = await findParticipant(deps, missionId, id);
    if (participant) deps.realtime.publish({ type: 'participant.updated', missionId, participant });
  }
}

/** Replaces the whole profile with what the searcher sent: a field left out is cleared. */
export async function saveFieldProfile(
  deps: ServiceDeps,
  searcherId: string,
  body: SaveSearcherFieldProfileBody,
): Promise<SearcherFieldProfile> {
  const values = {
    fitness: body.fitness ?? null,
    experience: body.experience ?? null,
    skills: body.skills ?? [],
    equipment: body.equipment ?? [],
    organization: body.organization ?? null,
    links: body.links ?? [],
    note: body.note ?? null,
  };
  const [row] = await deps.db
    .insert(searcherProfiles)
    .values({ searcherId, ...values })
    .onConflictDoUpdate({ target: searcherProfiles.searcherId, set: { ...values, updatedAt: new Date() } })
    .returning(fieldProfileColumns);
  if (!row) throw new Error('Searcher profile upsert returned no row');
  await publishProfileChange(deps, searcherId);
  return toFieldProfile(row);
}

/** Deletes every field; the commander's view loses it too (UC-F18). Deleting a profile that is not there is fine. */
export async function deleteFieldProfile(deps: ServiceDeps, searcherId: string): Promise<void> {
  const deleted = await deps.db
    .delete(searcherProfiles)
    .where(eq(searcherProfiles.searcherId, searcherId))
    .returning({ searcherId: searcherProfiles.searcherId });
  if (deleted.length > 0) await publishProfileChange(deps, searcherId);
}
