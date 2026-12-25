import {
  isActiveInPolygon,
  isSearcherProfileEmpty,
  poaTierOf,
  type MissingData,
  searcherFit,
  type AreaTraits,
  type FitProfile,
  type SearcherFit,
} from '@trace/domain';
import type { MissionPolygon, Participant, PolygonTerrain } from '@trace/schemas';
import type { PolygonPriority } from '../polygonPriority';

/** What the advice reads: the mission's areas, who is in it, and what is known about the ground and the probability. */
export interface AdviceInput {
  polygons: readonly Pick<MissionPolygon, 'id' | 'name'>[];
  participants: readonly Participant[];
  /** Undefined while the terrain loads or failed: the advice goes on without it, and says so. */
  terrain: readonly PolygonTerrain[] | undefined;
  /** Empty while there is no probability map. */
  priorities: ReadonlyMap<string, PolygonPriority>;
}

/** The profile the rules read, or null when the searcher filled in nothing (UC-F18). */
export function fitProfileOf(participant: Participant): FitProfile | null {
  const profile = participant.fieldProfile;
  if (!profile || isSearcherProfileEmpty(profile)) return null;
  return { fitness: profile.fitness, experience: profile.experience, skills: profile.skills };
}

const hasFirstAid = (participant: Participant) => !!participant.fieldProfile?.skills.includes('first_aid');

/** The fit of every searcher to every area, from the same data. TRACE only advises: the commander assigns (UC-C26). */
export function assignmentAdvice({ polygons, participants, terrain, priorities }: AdviceInput) {
  const highest = Math.max(0, ...[...priorities.values()].map((priority) => priority.current));
  const terrainById = new Map((terrain ?? []).map((t) => [t.polygonId, t]));
  const known = new Set(polygons.map((polygon) => polygon.id));

  /** What is known about an area; a searcher already in it does not count as someone to spread out. */
  const traitsOf = (polygonId: string, searcher: Participant | null): AreaTraits => {
    const ground = terrainById.get(polygonId);
    const priority = priorities.get(polygonId);
    return {
      slope: ground?.slope ?? null,
      landCover: ground?.landCover ?? null,
      poa: priority ? poaTierOf(priority.current, highest) : null,
      firstAiders: participants.filter(
        (other) => other.id !== searcher?.id && isActiveInPolygon(other, polygonId) && hasFirstAid(other),
      ).length,
    };
  };

  const fitOf = (searcher: Participant, polygonId: string): SearcherFit | null =>
    known.has(polygonId) ? searcherFit(fitProfileOf(searcher), traitsOf(polygonId, searcher)) : null;

  return {
    fitOf,
    /** What the advice lacks for an area: its terrain or the probability map. */
    missingOf(polygonId: string): MissingData[] {
      const traits = traitsOf(polygonId, null);
      return [
        ...(!traits.slope && !traits.landCover ? ['terrain' as const] : []),
        ...(traits.poa ? [] : ['probability' as const]),
      ];
    },
    /** The areas best first for this searcher; in the given order when there is no profile to rank by. */
    rankAreas<Area extends Pick<MissionPolygon, 'id'>>(searcher: Participant, areas: readonly Area[]) {
      const rows = areas.map((area) => ({ area, fit: fitOf(searcher, area.id) }));
      return rows.some((row) => row.fit) ? rows.sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0)) : rows;
    },
    /** The waiting searchers who suit the area, best first (a positive score only). */
    suitedSearchers(polygonId: string, limit = 5) {
      return participants
        .filter((p) => p.status === 'available')
        .map((searcher) => ({ searcher, fit: fitOf(searcher, polygonId) }))
        .filter((row): row is { searcher: Participant; fit: SearcherFit } => !!row.fit && row.fit.score > 0)
        .sort((a, b) => b.fit.score - a.fit.score || a.searcher.callsign - b.searcher.callsign)
        .slice(0, limit);
    },
  };
}

export type AssignmentAdvice = ReturnType<typeof assignmentAdvice>;
