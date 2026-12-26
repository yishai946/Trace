import { bookTableOf, type BookShares } from './bookShares';
import { PARAMETER_REASONS, TERRAIN_PARAMETERS, type TerrainParameters } from './parameters';
import {
  LAND_GROUNDS,
  PLACE_CLASSES,
  type CellGround,
  type ClassWeight,
  type LandGround,
  type PlaceClass,
  type TerrainWeights,
} from './types';

/** The book's classes each ground of a cell stands for; `ground` stands for those no other ground in the area names. */
const CLASSES_OF_GROUND: Record<Exclude<LandGround, 'ground'>, readonly PlaceClass[]> = {
  structure: ['structure'],
  road: ['road'],
  linear: ['linear'],
  drainage: ['drainage'],
  water: ['water'],
  woods: ['woods'],
  shrub: ['brush', 'scrub'],
  field: ['field'],
  rock: ['rock'],
};

const OSM_GROUNDS: readonly LandGround[] = ['structure', 'road', 'linear', 'drainage', 'water'];
const COVER_GROUNDS: readonly LandGround[] = ['woods', 'shrub', 'field', 'rock'];

export interface TerrainWeightOptions {
  /** The book's climate column: 'temperate', 'dry' or 'urban'. Default 'temperate' (Israel's populated north and centre). */
  climate?: string;
  /** Whether the land cover layer is loaded for the area: then woods, shrub, field and rock are told apart from `ground`. */
  landCover?: boolean;
  /** The parameters that are ours. Default `TERRAIN_PARAMETERS`; a sensitivity run passes changed values (#601). */
  parameters?: TerrainParameters;
}

const BLANK_SHARES: BookShares = {
  structure: null,
  road: null,
  linear: null,
  drainage: null,
  water: null,
  woods: null,
  brush: null,
  scrub: null,
  field: null,
  rock: null,
};

/** Moves `raw` toward 1 by how few cases there are, then caps it (decision in #582). */
export function softenedMultiplier(
  raw: number,
  cases: number | null,
  parameters: TerrainParameters = TERRAIN_PARAMETERS,
): number {
  const { halfWeightCases, maxMultiplier } = parameters;
  const trust = cases === null ? 0 : cases / (cases + halfWeightCases);
  return Math.min(maxMultiplier, Math.max(1 / maxMultiplier, 1 + (raw - 1) * trust));
}

function sumShares(shares: BookShares, classes: readonly PlaceClass[]): number | null {
  const known = classes.flatMap((place) => shares[place] ?? []);
  return known.length === 0 ? null : known.reduce((sum, share) => sum + share, 0);
}

function countGrounds(grounds: readonly CellGround[]): Partial<Record<CellGround, number>> {
  const counts: Partial<Record<CellGround, number>> = {};
  for (const ground of grounds) counts[ground] = (counts[ground] ?? 0) + 1;
  return counts;
}

function landMultipliers(
  shares: BookShares,
  soften: (raw: number) => number,
  counts: Partial<Record<CellGround, number>>,
  detectable: readonly LandGround[],
): Partial<Record<CellGround, ClassWeight>> {
  const land = LAND_GROUNDS.filter((ground) => (counts[ground] ?? 0) > 0);
  const landTotal = land.reduce((sum, ground) => sum + (counts[ground] ?? 0), 0);
  const named = detectable.flatMap((ground) => (ground === 'ground' ? [] : CLASSES_OF_GROUND[ground]));
  const pooled = PLACE_CLASSES.filter((place) => !named.includes(place));
  const bookShare = (ground: LandGround) => sumShares(shares, ground === 'ground' ? pooled : CLASSES_OF_GROUND[ground]);
  const covered = land.reduce((sum, ground) => sum + (bookShare(ground) ?? 0), 0);
  const classes: Partial<Record<CellGround, ClassWeight>> = {};
  for (const ground of land) {
    const share = bookShare(ground);
    const localShare = (counts[ground] ?? 0) / landTotal;
    const raw = share === null || covered === 0 ? 1 : share / covered / localShare;
    classes[ground] = { multiplier: soften(raw), bookShare: share, localShare };
  }
  return classes;
}

/**
 * The multiplier of each ground in an area, from the book's find-location table of the category. A multiplier is the
 * share of finds the book puts at that kind of place divided by the share of the local land of that kind, softened
 * toward 1 by the cases behind the table and capped. The table is a share of finds, not a density, so the ratio to the
 * local share is what turns it into a weight per cell. Sea and water bodies (`blocked`) are 0, except for a category
 * the book finds mostly at water. A blank in the book leaves the multiplier at 1.
 */
export function terrainWeights(
  categoryId: string,
  grounds: readonly CellGround[],
  options: TerrainWeightOptions = {},
): TerrainWeights {
  const parameters = options.parameters ?? TERRAIN_PARAMETERS;
  const book = bookTableOf(categoryId, options.climate ?? 'temperate');
  // Without a table every multiplier is 1, but the sea is still a barrier.
  const shares = book?.shares ?? BLANK_SHARES;
  const cases = book?.table.n ?? null;
  const counts = countGrounds(grounds);
  const classes = landMultipliers(
    shares,
    (raw) => softenedMultiplier(raw, cases, parameters),
    counts,
    options.landCover ? [...OSM_GROUNDS, ...COVER_GROUNDS] : OSM_GROUNDS,
  );
  const blocked = counts.blocked ?? 0;
  if (blocked > 0) {
    const landCells = LAND_GROUNDS.reduce((sum, ground) => sum + (counts[ground] ?? 0), 0);
    const drawn = (shares.water ?? 0) >= parameters.drawnToWaterShare;
    classes.blocked = {
      multiplier: drawn ? parameters.waterMarginWeight : 0,
      bookShare: shares.water,
      localShare: blocked / (blocked + landCells),
    };
  }
  return { classes, cases, origin: book ? { kind: 'book', source: book.table.source } : null };
}

/** The weight of one cell of the given ground: 1 where nothing is known about it. */
export function featureWeight(weights: TerrainWeights, ground: CellGround): number {
  return weights.classes[ground]?.multiplier ?? 1;
}

/** Why each parameter that is ours has its value, for the "our estimate" tooltip. */
export const TERRAIN_PARAMETER_REASONS = PARAMETER_REASONS;
