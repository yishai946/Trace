import {
  CLUE_STRENGTHS,
  MAX_CLUES_MASS,
  combineLayers,
  distanceModel,
  selectDistanceTable,
  envelopeOf,
  type TableSelection,
  type ClueStrength,
  type DistanceTuning,
  type LpbDistanceTable,
  type SightingSource,
  type TerrainWeights,
} from '@trace/domain';
import { addClues, buildProbabilityGrid, distanceMeters, hexCenter, type HexCell, type LngLat } from '@trace/geo';
import { PROBABILITY_LEVELS, type ProbabilityContainment } from '@trace/schemas';
import type { TerrainPoint } from '../terrain';
import type { ClueInput } from './probability.inputs';
import { directionLayer, type DirectionLayer, type Heading } from './probability.direction';
import { transitionAlternate } from './probability.transition';

/** What the terrain layers say about the middle of each cell, in the order given; null when the terrain is not loaded. */
export interface CellTerrain {
  cellWeights: number[];
  weights: TerrainWeights;
  layers: { slope: boolean; landCover: boolean };
}

/** The values of the calculation that are our own estimates; a sensitivity run passes changed ones (#601). */
export interface ProbabilityTuning extends DistanceTuning {
  clueStrengths?: Readonly<Record<SightingSource, Pick<ClueStrength, 'mass' | 'spreadMeters'>>>;
  maxCluesMass?: number;
}

export interface ProbabilityInput {
  origin: LngLat;
  categoryId: string;
  terrainType: string | null;
  /** The sightings the commander included in the heat map; they raise the probability around them (UC-C29). */
  clues?: readonly ClueInput[];
  /** The direction of travel the commander knows; it shapes the map for the categories the book has a table for (#944). */
  heading?: Heading | null;
  /** The terrain weight of each point; absent (or null) means the terrain is missing and every weight is 1. */
  /** Replaces our own estimates for a sensitivity run; absent means the defaults. */
  tuning?: ProbabilityTuning;
  terrainOf?: (points: TerrainPoint[], cellRadiusMeters: number) => Promise<CellTerrain>;
}

export interface ComputedCell {
  cell: HexCell;
  p: number;
  weight: number;
}

/** What a clue did: its strength (ours), and whether the map reached it. */
export interface AppliedClue extends ClueInput {
  mass: number;
  spreadMeters: number;
  applied: boolean;
}

export interface ComputedProbability {
  clues: AppliedClue[];
  cells: ComputedCell[];
  rowProbability: number;
  cellSizeMeters: number;
  radius95Meters: number;
  rangeRadiusMeters: number;
  containment: ProbabilityContainment[];
  table: LpbDistanceTable;
  /** How the table relates to the ground the commander named (UC-C24). */
  selection: TableSelection;
  requested: { climate: string; terrain: string | null } | null;
  terrain: CellTerrain | null;
  /** In the transition zone: the second table, and the factor that brought the higher of the two maps back to a total of 1. */
  transition: { alternate: LpbDistanceTable; alternateSelection: TableSelection; scale: number } | null;
  /** The direction the map was shaped by: null with no direction; `own` is null when the book has no table (not applied). */
  direction: { heading: Heading; own: DirectionLayer | null; alternate: DirectionLayer | null } | null;
}

/** The smallest sets of cells that hold 25, 50, 75 and 95% of all the probability (the rest of the world included). */
export function containmentOf(cells: readonly { p: number }[]): ProbabilityContainment[] {
  const sorted = cells.map((cell) => cell.p).sort((a, b) => b - a);
  return PROBABILITY_LEVELS.map((level) => {
    let sum = 0;
    for (const [index, p] of sorted.entries()) {
      sum += p;
      // A hair of slack, so a level that the cells reach exactly is not missed by float error.
      if (sum >= level - 1e-12) return { level, cells: index + 1, minProbability: p };
    }
    return { level, cells: sorted.length, minProbability: null };
  });
}

/**
 * The probability map of a missing person (UC-S05): the adaptive grid around the LKP, the book's distance layer
 * (#590) and the terrain weights (#591, #592) put together so that each distance ring keeps the mass of the distance
 * layer and the weights only share it out inside the ring (#842). Null when the book has no complete distance table
 * for the category. Experience is not an input: it stays out of the calculation.
 */
export async function computeProbability(input: ProbabilityInput): Promise<ComputedProbability | null> {
  const picked = selectDistanceTable(input.categoryId, input.terrainType);
  if (!picked) return null;
  const alternate = transitionAlternate(input.origin, input.categoryId, input.terrainType, picked);
  const radius95Meters = Math.max(picked.table.p95 ?? 0, alternate?.table.p95 ?? 0) * 1000;
  const grid = buildProbabilityGrid(input.origin, radius95Meters, input.tuning?.reachMargin);
  const centers = grid.cells.map((cell) => hexCenter(grid.origin, cell, grid.size));
  const terrain = input.terrainOf
    ? await input.terrainOf(
        centers.map(([lon, lat]) => ({ lon, lat })),
        grid.size,
      )
    : null;
  const layerCells = centers.map((center, index) => ({
    distanceMeters: distanceMeters(input.origin, center),
    areaSquareMeters: grid.cellAreaSquareMeters,
    weight: terrain?.cellWeights[index] ?? 1,
  }));
  const heading = input.heading ?? null;
  const directionOf = (selected: typeof picked) =>
    heading
      ? directionLayer({
          origin: input.origin,
          centers,
          cellRadiusMeters: grid.size,
          heading,
          categoryId: input.categoryId,
          climate: selected.table.climate,
        })
      : null;
  const layerOf = (selected: typeof picked, direction: DirectionLayer | null) =>
    combineLayers(
      direction
        ? layerCells.map((cell, index) => ({ ...cell, weight: cell.weight * (direction.weights[index] ?? 1) }))
        : layerCells,
      distanceModel(input.categoryId, selected.selector, input.tuning),
    );
  const ownDirection = directionOf(picked);
  const alternateDirection = alternate ? directionOf(alternate) : null;
  const own = layerOf(picked, ownDirection);
  const second = alternate ? layerOf(alternate, alternateDirection) : null;
  const combined = second
    ? envelopeOf(
        { probabilities: own.probabilities, row: own.rowProbability },
        { probabilities: second.probabilities, row: second.rowProbability },
      )
    : { probabilities: own.probabilities, row: own.rowProbability, scale: 1 };
  const clueStrengths = input.tuning?.clueStrengths ?? CLUE_STRENGTHS;
  const strengths = (input.clues ?? []).map((clue) => ({ clue, ...clueStrengths[clue.source] }));
  const withClues = addClues(
    centers.map((center, index) => ({ center, p: combined.probabilities[index] ?? 0 })),
    combined.row,
    strengths.map(({ clue, mass, spreadMeters }) => ({ position: clue.position, mass, spreadMeters })),
    { cellRadiusMeters: grid.size, maxTotalMass: input.tuning?.maxCluesMass ?? MAX_CLUES_MASS },
  );
  const cells = grid.cells.map((cell, index) => ({
    cell,
    p: withClues.probabilities[index] ?? 0,
    weight: terrain?.cellWeights[index] ?? 1,
  }));
  return {
    clues: strengths.map(({ clue, mass, spreadMeters }, index) => ({
      ...clue,
      mass,
      spreadMeters,
      applied: withClues.applied[index] ?? false,
    })),
    cells,
    rowProbability: withClues.rowProbability,
    cellSizeMeters: grid.size,
    radius95Meters,
    rangeRadiusMeters: grid.rangeRadiusMeters,
    containment: containmentOf(cells),
    table: picked.table,
    selection: picked.selection,
    requested: picked.requested,
    terrain,
    transition: alternate
      ? { alternate: alternate.table, alternateSelection: alternate.selection, scale: combined.scale }
      : null,
    direction: heading ? { heading, own: ownDirection, alternate: alternateDirection } : null,
  };
}
