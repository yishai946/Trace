import {
  areaSquareMeters,
  bearingDegrees,
  distanceMeters,
  hexRegionPolygons,
  labelPoint,
  probabilityCellArea,
  scanMinutesOf,
  splitIntoAreas,
  type LandCover,
  type LngLat,
  type LngLatPolygon,
  type SplitCell,
} from '@trace/geo';
import type { AreaSplitArea, AreaSplitResponse } from '@trace/schemas';

/** A cell of the level and what the terrain says about it. */
export interface ProposalCell {
  q: number;
  r: number;
  /** The probability the cell holds now. */
  p: number;
  landCover: LandCover | null;
  slopeMeanDeg: number | null;
}

export interface ProposalInput {
  origin: LngLat;
  cellSizeMeters: number;
  cells: readonly ProposalCell[];
  /** Edges no area may cross (`barrierKey`). */
  barriers: ReadonlySet<string>;
  maxMinutes: number;
  teams?: number;
  /** How many cells of the level were left out because an area already holds them. */
  inAreasCells: number;
}

/** From this mean slope a cell counts as steep, for the warning on an area. */
const STEEP_DEGREES = 20;

/** The polygon of the most ground among the pieces an area's cells outline, or null when they outline none. */
function mainPolygon(polygons: readonly LngLatPolygon[]): LngLatPolygon | null {
  let best: LngLatPolygon | null = null;
  for (const polygon of polygons) if (!best || areaSquareMeters(polygon) > areaSquareMeters(best)) best = polygon;
  return best;
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

/**
 * The proposal for a level: the cells that can be searched on foot, split into areas of about `maxMinutes` of one
 * team (`splitIntoAreas`), each with its outline, how much it holds, how long it takes and where it lies. Pure: the
 * caller loads the cells and the barriers, and saves nothing.
 */
export function proposeAreas(input: ProposalInput): AreaSplitResponse {
  const cellArea = probabilityCellArea(input.cellSizeMeters);
  const byKey = new Map(input.cells.map((cell) => [`${cell.q},${cell.r}`, cell]));
  const searchable: SplitCell[] = [];
  let unsearchable = 0;
  for (const cell of input.cells) {
    const cost = scanMinutesOf({
      areaSquareMeters: cellArea,
      landCover: cell.landCover,
      slopeMeanDeg: cell.slopeMeanDeg,
    });
    if (cost === null) unsearchable += 1;
    else searchable.push({ cell: { q: cell.q, r: cell.r }, probability: cell.p, cost });
  }
  const split = splitIntoAreas(searchable, { maxCost: input.maxMinutes, teams: input.teams, barriers: input.barriers });
  const areas = split.flatMap((area): AreaSplitArea[] => {
    const polygon = mainPolygon(hexRegionPolygons(input.origin, area.cells, input.cellSizeMeters));
    if (!polygon) return [];
    const steep = area.cells.filter((cell) => (byKey.get(`${cell.q},${cell.r}`)?.slopeMeanDeg ?? 0) >= STEEP_DEGREES);
    return [
      {
        priority: area.priority,
        polygon,
        squareKm: round(areaSquareMeters(polygon) / 1_000_000, 3),
        poa: Math.min(1, area.probability),
        minutes: Math.round(area.cost),
        bearingDegrees: bearingDegrees(input.origin, labelPoint(polygon)),
        distanceMeters: Math.round(distanceMeters(input.origin, labelPoint(polygon))),
        steepShare: round(steep.length / area.cells.length, 2),
        oversized: area.cost > input.maxMinutes * 1.001,
      },
    ];
  });
  const square = (cells: number) => round((cells * cellArea) / 1_000_000, 3);
  return {
    status: 'ready',
    areas,
    leftOut: { inAreasSquareKm: square(input.inAreasCells), unsearchableSquareKm: square(unsearchable) },
  };
}
