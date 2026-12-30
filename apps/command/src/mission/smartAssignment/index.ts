import { smartAssignment, type AssignmentPlan, type PlanArea, type PlanSearcher } from '@trace/domain';
import { areaSquareMeters, distanceOutsideMeters, scanMinutesOf } from '@trace/geo';
import type { MissionPolygon, Participant, PolygonTerrain } from '@trace/schemas';
import { fitProfileOf } from '../assignmentAdvice';
import type { PolygonPriority } from '../polygonPriority';

export interface PlanSources {
  selected: ReadonlySet<string>;
  participants: readonly Participant[];
  polygons: readonly MissionPolygon[];
  terrain: readonly PolygonTerrain[] | undefined;
  /** Empty while there is no probability map. */
  priorities: ReadonlyMap<string, PolygonPriority>;
  /** The participants whose SOS is open. */
  activeSos: ReadonlySet<string>;
  /** Where each pending move sends its searcher (decision 140); null is the rally point. */
  pendingMoves: ReadonlyMap<string, string | null>;
  now: Date;
}

/** The areas open for assignment: a completed one is not offered. */
export const openAreas = (polygons: readonly MissionPolygon[]) =>
  polygons.filter((polygon) => polygon.status !== 'completed');

/** Where a searcher is, or is on their way to: a pending move counts at its target, so it is not manned twice. */
const areaIdOf = (p: Participant, sources: PlanSources) =>
  sources.pendingMoves.has(p.id) ? (sources.pendingMoves.get(p.id) ?? null) : p.polygonId;

function searcherOf(participant: Participant, sources: PlanSources): PlanSearcher {
  const { position } = participant;
  return {
    id: participant.id,
    callsign: participant.callsign,
    profile: fitProfileOf(participant),
    areaId: areaIdOf(participant, sources),
    movePending: sources.pendingMoves.has(participant.id),
    taskStatus: participant.taskStatus,
    ended: participant.status === 'ended',
    offline: participant.offline,
    activeSos: sources.activeSos.has(participant.id),
    distances: position
      ? new Map(sources.polygons.map((area) => [area.id, distanceOutsideMeters(position, area.geometry)]))
      : null,
    positionAt: participant.positionAt ? new Date(participant.positionAt) : null,
    battery: participant.battery?.level ?? null,
  };
}

function areaOf(polygon: MissionPolygon, sources: PlanSources): PlanArea {
  const ground = sources.terrain?.find((row) => row.polygonId === polygon.id);
  const others = sources.participants.filter(
    (p) => areaIdOf(p, sources) === polygon.id && p.status !== 'ended' && !sources.selected.has(p.id),
  );
  return {
    id: polygon.id,
    traits: { slope: ground?.slope ?? null, landCover: ground?.landCover ?? null },
    probability: sources.priorities.get(polygon.id)?.current ?? null,
    scanMinutes: scanMinutesOf({
      areaSquareMeters: areaSquareMeters(polygon.geometry),
      landCover: ground?.landCover ?? null,
      slopeMeanDeg: ground?.slope?.meanDeg ?? null,
    }),
    others: {
      count: others.length,
      firstAiders: others.filter((p) => p.fieldProfile?.skills.includes('first_aid')).length,
    },
  };
}

/** The smart assignment of the selected searchers, from what Command already holds about the mission (UC-C32). */
export function planAssignment(sources: PlanSources): AssignmentPlan {
  return smartAssignment({
    searchers: sources.participants.filter((p) => sources.selected.has(p.id)).map((p) => searcherOf(p, sources)),
    areas: openAreas(sources.polygons).map((polygon) => areaOf(polygon, sources)),
    now: sources.now,
  });
}
