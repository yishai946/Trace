import {
  areaSquareMeters,
  bearingDegrees,
  distanceMeters,
  hexRegionPolygons,
  labelPoint,
  probabilityCellArea,
  scanMinutesOf,
  snapAreas,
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
  /** There is no terrain data for the cell. */
  unmapped: boolean;
}

export interface ProposalInput {
  origin: LngLat;
  cellSizeMeters: number;
  cells: readonly ProposalCell[];
  /** Edges no area may cross (`barrierKey`). */
  barriers: ReadonlySet<string>;
  /** Edges an area does not grow over but may be joined across (`barrierKey`): main roads and streams. */
  borders?: ReadonlySet<string>;
  /** Roads and streams the borders of the areas are moved onto, in longitude and latitude. */
  snapLines?: readonly LngLat[][];
  /** Areas the mission already has: a snapped border does not reach into them. */
  held?: readonly LngLatPolygon[];
  /** Propose only this many areas, the most worth searching first (a wave); all of them when not given. */
  waveSize?: number;
  /** What the wave was sized from, passed on to the response. */
  waveBasis?: { searchers: number; freeAreas: number };
  maxMinutes: number;
  teams?: number;
  /** How many cells of the level were left out because an area already holds them. */
  inAreasCells: number;
}

/** An area holds at least about this many cells, so a coarse grid still joins cells into one area a team can search. */
const MIN_CELLS_PER_AREA = 6;

/** From this mean slope a cell counts as steep, for the warning on an area. */
const STEEP_DEGREES = 20;

/** The polygon of the most ground among the pieces an area's cells outline, or null when they outline none. */
function mainPolygon(polygons: readonly LngLatPolygon[]): LngLatPolygon | null {
  let best: LngLatPolygon | null = null;
  for (const polygon of polygons) if (!best || areaSquareMeters(polygon) > areaSquareMeters(best)) best = polygon;
  return best;
}

/** The most minutes an area may take: what was asked, or room for `MIN_CELLS_PER_AREA` typical cells if that is more. */
function capOf(maxMinutes: number, costs: readonly number[]): number {
  const sorted = [...costs].sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return Math.max(maxMinutes, typical * MIN_CELLS_PER_AREA);
}

/** The kind of ground an area keeps to: built-up land, wooded land, or open ground (fields, grass, bare ground). */
function groundOf(landCover: LandCover | null): string {
  if (landCover === 'built') return 'built';
  return landCover === 'tree' || landCover === 'shrub' || landCover === 'mangrove' ? 'wooded' : 'open';
}

/** How far a border may move onto a road or stream, and how finely it is cut to do so: in step with the grid. */
const snapOptions = (cellSizeMeters: number) => {
  const tolerance = Math.min(120, Math.max(15, cellSizeMeters * 0.5));
  return { tolerance, step: Math.min(40, Math.max(10, tolerance / 2)) };
};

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
    else
      searchable.push({ cell: { q: cell.q, r: cell.r }, probability: cell.p, cost, group: groundOf(cell.landCover) });
  }
  const cap = capOf(
    input.maxMinutes,
    searchable.map((cell) => cell.cost),
  );
  const split = splitIntoAreas(searchable, {
    maxCost: cap,
    teams: input.teams,
    barriers: input.barriers,
    softBarriers: input.borders,
  });
  const outlines = split.map((area) => mainPolygon(hexRegionPolygons(input.origin, area.cells, input.cellSizeMeters)));
  const whole = outlines.flatMap((outline) => (outline ? [outline] : []));
  const snapped = snapAreas(whole, input.snapLines ?? [], input.held ?? [], snapOptions(input.cellSizeMeters));
  let next = 0;
  const areas = split.flatMap((area, index): AreaSplitArea[] => {
    const polygon = outlines[index] ? snapped[next++] : null;
    if (!polygon) return [];
    const steep = area.cells.filter((cell) => (byKey.get(`${cell.q},${cell.r}`)?.slopeMeanDeg ?? 0) >= STEEP_DEGREES);
    const unmapped = area.cells.filter((cell) => byKey.get(`${cell.q},${cell.r}`)?.unmapped);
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
        // Rounded up, so a few cells without data still show.
        unmappedShare: Math.ceil((unmapped.length / area.cells.length) * 100) / 100,
        oversized: area.cost > cap * 1.001,
      },
    ];
  });
  const wave = input.waveSize === undefined ? areas : areas.slice(0, input.waveSize);
  const poaOf = (list: readonly AreaSplitArea[]) => list.reduce((sum, area) => sum + area.poa, 0);
  const square = (cells: number) => round((cells * cellArea) / 1_000_000, 3);
  return {
    status: 'ready',
    areas: wave,
    wave:
      input.waveSize === undefined
        ? undefined
        : {
            size: input.waveSize,
            total: areas.length,
            poaInWave: round(poaOf(wave), 4),
            poaLeft: round(poaOf(areas.slice(wave.length)), 4),
            searchers: input.waveBasis?.searchers ?? 0,
            freeAreas: input.waveBasis?.freeAreas ?? 0,
          },
    leftOut: { inAreasSquareKm: square(input.inAreasCells), unsearchableSquareKm: square(unsearchable) },
  };
}
