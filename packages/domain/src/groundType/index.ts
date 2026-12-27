import { climateAt } from '../lpb/transition';
import { TERRAIN_TYPE_LABELS, type TerrainType } from '../missionProfile';

type LngLat = readonly [number, number];

/** What the terrain layers say at one place; a field is null where the layer has no data. */
export interface GroundSample {
  elevationM: number | null;
  slopeDeg: number | null;
  /** The name of the WorldCover class (`built`, `tree`, ...). */
  landCover: string | null;
}

/** Distances from the last known point, in meters, at which the ground is sampled (with the point itself). */
export const GROUND_SAMPLE_RADII_M = [500, 1500, 3000] as const;
const BEARINGS = 8;
const METERS_PER_DEGREE = 111_320;

/** The last known point and a ring of points around it at each radius: where the terrain is read. Our choice (#917). */
export function groundSamplePoints([lng, lat]: LngLat): [number, number][] {
  const rings = GROUND_SAMPLE_RADII_M.flatMap((radius) =>
    Array.from({ length: BEARINGS }, (_, i): [number, number] => {
      const angle = (2 * Math.PI * i) / BEARINGS;
      const dLat = (radius * Math.cos(angle)) / METERS_PER_DEGREE;
      const dLng = (radius * Math.sin(angle)) / (METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180));
      return [lng + dLng, lat + dLat];
    }),
  );
  return [[lng, lat], ...rings];
}

/** At least this share of the built-up samples makes the ground urban. Our choice, tuned on fixtures (#917). */
export const URBAN_SHARE = 0.5;
/** An elevation range at least this wide around the point, or a median slope at least `MOUNTAIN_SLOPE_DEG`, is mountain. */
export const MOUNTAIN_RELIEF_M = 150;
export const MOUNTAIN_SLOPE_DEG = 10;

export interface InferredGround {
  type: TerrainType;
  climate: 'temperate' | 'dry';
  /** The climate of the point is in the transition zone: the map shows the other climate as well (UC-C24). */
  inTransitionZone: boolean;
  builtShare: number | null;
  reliefM: number | null;
  medianSlopeDeg: number | null;
}

const present = (values: (number | null)[]): number[] => values.filter((value): value is number => value !== null);

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/**
 * The ground type from the last known point (decision 127): the climate from the point itself (the transition zone
 * counts as temperate; the map adds the dry table, UC-C24), urban where most of the surroundings are built up,
 * mountain where the surroundings rise or are steep. Null when the terrain gave too little to go on (under half the
 * samples have elevation data), which leaves the default table.
 */
export function inferGroundType(point: LngLat, samples: readonly GroundSample[]): InferredGround | null {
  const elevations = present(samples.map((sample) => sample.elevationM));
  if (samples.length === 0 || elevations.length * 2 < samples.length) return null;
  const climate = climateAt(point);
  const covers = samples.flatMap((sample) => (sample.landCover ? [sample.landCover] : []));
  const builtShare = covers.length ? covers.filter((cover) => cover === 'built').length / covers.length : null;
  const slopes = present(samples.map((sample) => sample.slopeDeg));
  const reliefM = Math.max(...elevations) - Math.min(...elevations);
  const medianSlopeDeg = slopes.length ? median(slopes) : null;
  const base = { inTransitionZone: climate === 'transition', builtShare, reliefM, medianSlopeDeg };
  const dryOrTemperate = climate === 'dry' ? 'dry' : 'temperate';
  if (builtShare !== null && builtShare >= URBAN_SHARE) return { ...base, type: 'urban', climate: dryOrTemperate };
  const mountain = reliefM >= MOUNTAIN_RELIEF_M || (medianSlopeDeg ?? 0) >= MOUNTAIN_SLOPE_DEG;
  return { ...base, type: `${dryOrTemperate}-${mountain ? 'mountain' : 'flat'}`, climate: dryOrTemperate };
}

/** Why the ground was inferred, in a line for the commander. */
export function groundReason(ground: InferredGround): string {
  const label = TERRAIN_TYPE_LABELS[ground.type];
  const detail =
    ground.type === 'urban'
      ? `${Math.round((ground.builtShare ?? 0) * 100)}% מהסביבה בנויה`
      : `הפרש גובה ${Math.round(ground.reliefM ?? 0)} מ׳ בסביבה`;
  return `${label} (${detail})${ground.inTransitionZone ? ', באזור המעבר בין אקלימים' : ''}`;
}
