import {
  CLUE_STRENGTHS,
  DISTANCE_MIN_POWER,
  MAP_REACH_BEYOND_P95,
  MAX_CLUES_MASS,
  TERRAIN_PARAMETERS,
  type SightingSource,
  type TerrainParameters,
} from '@trace/domain';
import { COVERAGE_STRIP_WIDTH_METERS, sweepWidthMeters, type LandCover } from '@trace/geo';

/** Sweep width groups: the forest value is the one from a published experiment, the others are our estimates. */
export type SweepGroup = 'forest' | 'open' | 'dense' | 'built';

/** The values of the probability map that are ours, all in one place, so a run can move one and leave the rest. */
export interface Tuning {
  terrain: TerrainParameters;
  /** How far past the book's 95% radius the map reaches, as a share of that radius. */
  reachMargin: number;
  minPower: number;
  clues: Record<SightingSource, { mass: number; spreadMeters: number }>;
  maxCluesMass: number;
  /** Sweep width in meters of each group of land cover. */
  sweep: Record<SweepGroup, number>;
  /** Width of the strip a track covers, meters. */
  stripWidthMeters: number;
}

/** The values the system uses now, read from the code, so the baseline of a run is the real baseline. */
export function baselineTuning(): Tuning {
  return {
    terrain: { ...TERRAIN_PARAMETERS },
    reachMargin: MAP_REACH_BEYOND_P95 - 1,
    minPower: DISTANCE_MIN_POWER,
    clues: {
      self: { mass: CLUE_STRENGTHS.self.mass, spreadMeters: CLUE_STRENGTHS.self.spreadMeters },
      witness: { mass: CLUE_STRENGTHS.witness.mass, spreadMeters: CLUE_STRENGTHS.witness.spreadMeters },
    },
    maxCluesMass: MAX_CLUES_MASS,
    sweep: {
      forest: sweepWidthMeters('tree'),
      open: sweepWidthMeters('bare'),
      dense: sweepWidthMeters('shrub'),
      built: sweepWidthMeters('built'),
    },
    stripWidthMeters: COVERAGE_STRIP_WIDTH_METERS,
  };
}

const GROUP_OF_COVER: Partial<Record<LandCover, SweepGroup>> = {
  tree: 'forest',
  grass: 'open',
  crop: 'open',
  bare: 'open',
  snow: 'open',
  moss: 'open',
  shrub: 'dense',
  wetland: 'dense',
  mangrove: 'dense',
  built: 'built',
};

/** The sweep width of a land cover under a tuning; open water is 0 and a cover with no group keeps its default. */
export function sweepOf(tuning: Tuning, cover: LandCover | null): number {
  if (cover === 'water') return 0;
  const group = cover === null ? 'open' : GROUP_OF_COVER[cover];
  return group ? tuning.sweep[group] : sweepWidthMeters(cover);
}
