import type { TaskStatus } from '../participation';
import type { AreaTraits, FitProfile, SearcherFit } from '../searcherFit';

/** A selected searcher, as the smart assignment reads them. */
export interface PlanSearcher {
  id: string;
  callsign: number;
  /** Null when they filled in nothing (UC-F18). */
  profile: FitProfile | null;
  /** The area they are assigned to now. */
  areaId: string | null;
  taskStatus: TaskStatus | null;
  ended: boolean;
  offline: boolean;
  activeSos: boolean;
  /** A move already waits for their confirmation (decision 140); `areaId` is then where it sends them. */
  movePending?: boolean;
  /** The straight line from their last position to each area, in meters; null when there is no position. */
  distances: ReadonlyMap<string, number> | null;
  positionAt: Date | null;
  battery: number | null;
}

/** A search area that may take people. */
export interface PlanArea {
  id: string;
  traits: Omit<AreaTraits, 'poa' | 'firstAiders'>;
  /** The probability it holds now; null while there is no probability map. */
  probability: number | null;
  /** Minutes one team needs to search it (`scanMinutesOf`); null when that cannot be told. */
  scanMinutes: number | null;
  /** The searchers assigned to it who were not selected. Selected ones that are left out are counted by the plan. */
  others: { count: number; firstAiders: number };
}

/** Why a selected searcher is not planned for at all. */
export type ExcludedReason = 'sos' | 'ended' | 'paused' | 'offline' | 'pending';
/** Why a searcher without an area gets none. */
export type UnassignedReason = 'no_areas' | 'all_manned' | 'steep_alone' | 'keeps_area';
export type PlanWarning = 'no_location' | 'stale_location' | 'low_battery' | 'searching' | 'alone_on_steep';
/** Data the whole plan was made without, said to the commander. */
export type PlanGap = 'terrain' | 'probability';

export interface PlanLine {
  searcherId: string;
  areaId: string;
  /** `move` leaves another area; `stay` changes nothing. */
  kind: 'assign' | 'move' | 'stay';
  distanceMeters: number | null;
  /** Null without a profile: there is then no fit to report. */
  fit: SearcherFit | null;
  /** The area is among the most probable of the mission. */
  priority: 'high' | 'normal' | 'low' | null;
  warnings: PlanWarning[];
}

export interface AssignmentPlan {
  lines: PlanLine[];
  unassigned: { searcherId: string; reason: UnassignedReason }[];
  excluded: { searcherId: string; reason: ExcludedReason }[];
  /** Areas the plan leaves short of the people they need, the most probable first. */
  short: { areaId: string; missing: number }[];
  missing: PlanGap[];
}
