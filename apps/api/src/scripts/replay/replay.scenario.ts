import { distanceMeters, type LngLat } from '@trace/geo';

// The assumptions of docs/research/replay/README.md. They were written before the first run and are not tuned.

export const LKP: LngLat = [34.57, 31.7];
export const CATEGORY = 'child-4-6';
export const TERRAIN_TYPE = 'temperate-flat';

/** Hours are counted from 12:50 on the Thursday the child was last seen. */
export const LAST_SEEN_HOUR = 12 + 50 / 60;
export const atClock = (hour: number, day = 0) => day * 24 + hour - LAST_SEEN_HOUR;

/** Searchers working assigned ground, from each hour on. */
export const FORCE = [
  { from: atClock(14), searchers: 10 },
  { from: atClock(16), searchers: 30 },
  { from: atClock(18), searchers: 60 },
  { from: atClock(6, 1), searchers: 100 },
] as const;

export const NIGHT = { from: atClock(19.75), to: atClock(5 + 50 / 60, 1) };
export const END_HOUR = atClock(14, 1);
export const STEP_HOURS = 0.25;

/** When the child stops at the find point; the first is the main run. */
export const ARRIVALS = [atClock(17), atClock(14.5), atClock(21)] as const;

const NITZANIM_BEACH: LngLat = [34.5998, 31.7448];
/** The point `meters` from the last known point on the straight line towards `to` (flat ground is exact enough here). */
const towards = (to: LngLat, meters: number): LngLat => {
  const share = meters / distanceMeters(LKP, to);
  return [LKP[0] + (to[0] - LKP[0]) * share, LKP[1] + (to[1] - LKP[1]) * share];
};

/** Added after the first run: the written 3.8 km point fell on the waterline, so it is scored this far inland (east). */
const INLAND_DEGREES = 0.0027;
const [reportedLon, reportedLat] = towards(NITZANIM_BEACH, 3800);

/** The stretch towards Nitzanim where the reports put the find (added after the first run): distance and bearing. */
export const STRETCH = { minMeters: 3500, maxMeters: 6000, minBearing: -10, maxBearing: 70 };

/** Where the child may have been found: for scoring only, never an input of the engine. */
export const FIND_POINTS: readonly { id: string; label: string; point: LngLat }[] = [
  { id: 'dataset', label: 'dataset point', point: [34.6, 31.73] },
  { id: 'reported-3.8', label: '3.8 km towards Nitzanim beach', point: [reportedLon + INLAND_DEGREES, reportedLat] },
  { id: 'beach', label: 'Nitzanim beach', point: NITZANIM_BEACH },
];
