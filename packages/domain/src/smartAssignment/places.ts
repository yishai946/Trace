import { poaTierOf, searcherFit, steepnessOf, type SearcherFit } from '../searcherFit';
import type { PlanArea, PlanSearcher } from './types';
import {
  DISTANCE_CAP,
  DISTANCE_PER_KM,
  FIT_POINT_VALUE,
  LOWEST_AREA_WEIGHT,
  MAX_TEAM,
  MIN_TEAM,
  PLACE_DECAY,
  PLACE_VALUE,
  STAY_BONUS,
  STAY_SEARCHING_BONUS,
  TARGET_AREA_MINUTES,
  UNKNOWN_DISTANCE_COST,
} from './weights';

/** One person's place in an area. */
export interface Place {
  area: PlanArea;
  /** What the area is worth to man with one more person. */
  value: number;
}

/** How many people the area should hold in all. */
export function teamSizeOf(area: Pick<PlanArea, 'scanMinutes'>): number {
  const byTime = area.scanMinutes === null ? MIN_TEAM : Math.ceil(area.scanMinutes / TARGET_AREA_MINUTES);
  return Math.min(MAX_TEAM, Math.max(MIN_TEAM, byTime));
}

const highestOf = (areas: readonly PlanArea[]) => Math.max(0, ...areas.map((area) => area.probability ?? 0));

export const tierOf = (area: PlanArea, areas: readonly PlanArea[]) =>
  area.probability === null ? null : poaTierOf(area.probability, highestOf(areas));

/** The free places of all areas. Without a probability map all areas weigh the same. */
export function placesOf(areas: readonly PlanArea[]): Place[] {
  const highest = highestOf(areas);
  return areas.flatMap((area) => {
    const share = highest > 0 ? (area.probability ?? 0) / highest : 1;
    const weight = LOWEST_AREA_WEIGHT + (1 - LOWEST_AREA_WEIGHT) * share;
    const free = Math.max(0, teamSizeOf(area) - area.others.count);
    return Array.from({ length: free }, (_, index) => ({
      area,
      value: PLACE_VALUE * weight * (PLACE_DECAY[area.others.count + index] ?? 0),
    }));
  });
}

export function fitOf(searcher: PlanSearcher, area: PlanArea, areas: readonly PlanArea[]): SearcherFit | null {
  return searcherFit(searcher.profile, {
    ...area.traits,
    poa: tierOf(area, areas),
    firstAiders: area.others.firstAiders,
  });
}

function distanceCost(searcher: PlanSearcher, areaId: string): number {
  const meters = searcher.distances?.get(areaId);
  if (meters === undefined) return UNKNOWN_DISTANCE_COST;
  return Math.min(DISTANCE_CAP, (meters / 1000) * DISTANCE_PER_KM);
}

/** What giving this place to this searcher is worth. At least 1, so a needed place is never left empty on purpose. */
export function placeValue(searcher: PlanSearcher, place: Place, areas: readonly PlanArea[]): number {
  const fit = fitOf(searcher, place.area, areas);
  const stays = searcher.areaId === place.area.id;
  const bonus = stays ? (searcher.taskStatus === 'searching' ? STAY_SEARCHING_BONUS : STAY_BONUS) : 0;
  const value = place.value + (fit?.score ?? 0) * FIT_POINT_VALUE - distanceCost(searcher, place.area.id) + bonus;
  return Math.max(1, value);
}

export const isExperienced = (searcher: PlanSearcher) =>
  searcher.profile?.experience === 'some' || searcher.profile?.experience === 'rescue_unit';

/** Ground nobody inexperienced should be on alone. */
export const isHardGround = (area: PlanArea) => steepnessOf(area.traits.slope) === 'steep';
