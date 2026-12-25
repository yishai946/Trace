import type { LandCover } from '../terrain';

/** Where a sweep width comes from. `published` is a field experiment; `estimate` is our own assumption. */
export type SweepWidthOrigin = 'published' | 'estimate';

export interface SweepWidthDefault {
  /** Effective sweep width in meters for a medium-visibility adult subject, by day. */
  readonly meters: number;
  readonly origin: SweepWidthOrigin;
  /**
   * `true` only when the value was checked against the paper itself. The forest value so far came from search
   * summaries; the papers were blocked from the build environment. Check it before presenting it as published fact.
   */
  readonly verified: boolean;
  readonly note: string;
}

const OPEN_GROUND_ESTIMATE: SweepWidthDefault = Object.freeze({
  meters: 64,
  origin: 'estimate',
  verified: false,
  note: 'Our estimate: no sweep-width experiment in open ground or desert was found, so the temperate-forest value is reused.',
});

const DENSE_ESTIMATE: SweepWidthDefault = Object.freeze({
  meters: 40,
  origin: 'estimate',
  verified: false,
  note: 'Our estimate: lower than open ground because vegetation or water hides a person.',
});

function freezeEntries(entries: Record<LandCover, SweepWidthDefault>): Readonly<Record<LandCover, SweepWidthDefault>> {
  for (const entry of Object.values(entries)) Object.freeze(entry);
  return Object.freeze(entries);
}

/**
 * Default sweep width per land cover (decision 6 in #582). Only the forest value comes from a published experiment
 * (Koester et al., Journal of Search & Rescue, vol. 4 no. 1, 2020: temperate forest, medium-visibility adult, 64 m by
 * day and 22 m at night). Every other class is our own estimate and says so.
 */
export const SWEEP_WIDTH_DEFAULTS: Readonly<Record<LandCover, SweepWidthDefault>> = freezeEntries({
  tree: {
    meters: 64,
    origin: 'published',
    verified: false,
    note: 'Koester et al. 2020, temperate forest, medium-visibility adult, day. Not yet checked against the paper.',
  },
  shrub: DENSE_ESTIMATE,
  grass: OPEN_GROUND_ESTIMATE,
  crop: OPEN_GROUND_ESTIMATE,
  built: {
    meters: 30,
    origin: 'estimate',
    verified: false,
    note: 'Our estimate: buildings and fences block the line of sight.',
  },
  bare: OPEN_GROUND_ESTIMATE,
  snow: OPEN_GROUND_ESTIMATE,
  water: {
    meters: 0,
    origin: 'estimate',
    verified: false,
    note: 'Our estimate: searchers do not walk a search track on open water.',
  },
  wetland: DENSE_ESTIMATE,
  mangrove: { ...DENSE_ESTIMATE, meters: 30 },
  moss: OPEN_GROUND_ESTIMATE,
});

/** Night sweep width over day sweep width in the same forest experiment: 22 m / 64 m. */
export const NIGHT_SWEEP_WIDTH_FACTOR = 22 / 64;

/** Sweep width in meters for a land cover; `null` (no data) falls back to open ground. */
export function sweepWidthMeters(cover: LandCover | null, options: { night?: boolean } = {}): number {
  const day = SWEEP_WIDTH_DEFAULTS[cover ?? 'bare'].meters;
  return options.night ? day * NIGHT_SWEEP_WIDTH_FACTOR : day;
}

const positive = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

/** Coverage C = W x L / A: the area swept by a track of length L and sweep width W, over the area A. */
export function coverageOf(input: {
  sweepWidthMeters: number;
  trackLengthMeters: number;
  areaSquareMeters: number;
}): number {
  const area = positive(input.areaSquareMeters);
  if (area === 0) return 0;
  return (positive(input.sweepWidthMeters) * positive(input.trackLengthMeters)) / area;
}

/** Probability of detection for a coverage, POD = 1 - e^(-C) (random search). */
export function probabilityOfDetection(coverage: number): number {
  return 1 - Math.exp(-positive(coverage));
}

/** POD after several searchers or passes: their coverages add up, so the chances combine as 1 - e^(-sum). */
export function cumulativeProbabilityOfDetection(coverages: readonly number[]): number {
  return probabilityOfDetection(coverages.reduce((sum, coverage) => sum + positive(coverage), 0));
}
