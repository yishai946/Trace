import { sweepWidthMeters } from '../sweepWidth';
import type { LandCover } from '../terrain';

/** How fast a team searches, meters of ground walked a minute. Our estimate (about 1.8 km/h), not from the book. */
export const SEARCH_SPEED_METERS_PER_MINUTE = 30;

/** From this mean slope the ground is not searched on foot, and a cell that steep is left out of the areas. Our estimate. */
export const IMPASSABLE_SLOPE_DEGREES = 45;

/** How much longer a slope takes than flat ground: 1 up to 10 degrees, then rising to 3 at the impassable slope. */
export function slopeEffort(meanDeg: number | null): number {
  if (meanDeg === null || meanDeg <= 10) return 1;
  return 1 + (2 * (Math.min(meanDeg, IMPASSABLE_SLOPE_DEGREES) - 10)) / (IMPASSABLE_SLOPE_DEGREES - 10);
}

/**
 * Minutes one team needs to search a piece of ground: its area over the strip a searcher sees (the sweep width of the
 * land cover) and how far a team walks in a minute, stretched by the slope. Null when it cannot be searched on foot
 * (open water, or too steep). The speed and the slope effort are our own estimates (decision 134).
 */
export function scanMinutesOf(input: {
  areaSquareMeters: number;
  landCover: LandCover | null;
  slopeMeanDeg: number | null;
}): number | null {
  const width = sweepWidthMeters(input.landCover);
  if (width <= 0 || (input.slopeMeanDeg ?? 0) >= IMPASSABLE_SLOPE_DEGREES) return null;
  return (input.areaSquareMeters / (width * SEARCH_SPEED_METERS_PER_MINUTE)) * slopeEffort(input.slopeMeanDeg);
}
