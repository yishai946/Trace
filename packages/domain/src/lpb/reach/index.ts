import type { MassModel } from '../combine';

/**
 * Walking speed of each category, in km/h, kept on the generous side so that the time limit cuts only what a person
 * clearly could not have reached (decision 132). Our own estimates, not the book's: the book gives where people were
 * found, not how fast they went. `null` means the category does not travel on foot (vehicle, aircraft, boat, bicycle,
 * horse, skis, an abduction, or "other"), so time gives no limit.
 */
export const REACH_SPEED_KMH: Readonly<Record<string, number | null>> = {
  abduction: null,
  aircraft: null,
  angler: 5,
  atv: null,
  autistic: 7,
  camper: 5,
  caver: 3,
  'child-1-3': 2,
  'child-4-6': 3,
  'child-7-9': 4,
  'child-10-12': 5,
  'youth-13-15': 6,
  climber: 4,
  dementia: 3,
  despondent: 5,
  gatherer: 4,
  hiker: 6,
  'horseback-rider': null,
  hunter: 5,
  'mental-illness': 6,
  'intellectual-disability': 5,
  'mountain-biker': null,
  other: null,
  runner: 12,
  'skier-alpine': null,
  'skier-nordic': null,
  snowboarder: null,
  snowmobiler: null,
  snowshoer: 3,
  'substance-abuse': 5,
  'urban-entrapment': null,
  vehicle: null,
  'water-related': null,
  worker: 5,
};

/** What mobility does to the speed; "full" or not given changes nothing. Our estimate. */
export const MOBILITY_SPEED_FACTOR: Readonly<Record<string, number>> = { full: 1, limited: 0.5, 'very-limited': 0.25 };

/** The limit never goes below this, so the first minutes keep the point's neighborhood (the last known point is not exact). Our estimate. */
export const MIN_REACH_METERS = 250;

export interface Reach {
  meters: number;
  speedKmh: number;
}

/**
 * How far from the last known point the person can have gone on foot since `elapsedMs`, or null when time gives no
 * limit: a category that does not travel on foot, a time that is not known, in the future, or not a number. A wrong
 * time therefore never cuts the map. A straight line at the speed of the category, lowered by mobility.
 */
export function reachSince(input: {
  categoryId: string;
  mobility: string | null;
  elapsedMs: number | null;
}): Reach | null {
  const speed = REACH_SPEED_KMH[input.categoryId] ?? null;
  const { elapsedMs } = input;
  if (speed === null || elapsedMs === null || !Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
  const speedKmh = speed * (MOBILITY_SPEED_FACTOR[input.mobility ?? 'full'] ?? 1);
  return { speedKmh, meters: Math.max(MIN_REACH_METERS, ((speedKmh * elapsedMs) / 3_600_000) * 1000) };
}

/**
 * The distance model limited to `reachMeters`: the book's distribution conditioned on the person being within reach,
 * so the mass of each ring inside the reach is scaled by 1 over the share the book puts there and nothing is left
 * for rings beyond it. The total stays 1; the rings do not grow with time. A reach at or past the map's edge changes
 * nothing, so the limit ends by itself.
 */
export function limitedToReach(model: MassModel, reachMeters: number): MassModel {
  if (!(reachMeters < model.maxMeters)) return model;
  const within = model.cdf(reachMeters);
  if (!(within > 0)) return model;
  return {
    maxMeters: reachMeters,
    rowProbability: 0,
    cdf: (meters) => Math.min(1, model.cdf(Math.min(meters, reachMeters)) / within),
  };
}
