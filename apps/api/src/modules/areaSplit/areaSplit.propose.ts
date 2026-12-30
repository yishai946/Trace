import {
  areaSquareMeters,
  bearingDegrees,
  distanceMeters,
  labelPoint,
  probabilityCellArea,
  scanMinutesOf,
  splitByBlocks,
  type BlockCell,
  type BlockLine,
  type HexCell,
  type LandCover,
  type LngLat,
  type LngLatPolygon,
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
  /** Roads, tracks and streams: the borders of the areas lie on them, in longitude and latitude. */
  lines?: readonly BlockLine[];
  /** The middle of each building: where many stand close, the ground is built-up and an area keeps to one side of it. */
  buildings?: readonly LngLat[];
  /** Areas the mission already has: a new area does not reach into them. */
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

/** The most minutes an area may take: what was asked, or room for `MIN_CELLS_PER_AREA` typical cells if that is more. */
function capOf(maxMinutes: number, costs: readonly number[]): number {
  const sorted = [...costs].sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return Math.max(maxMinutes, typical * MIN_CELLS_PER_AREA);
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

/**
 * The proposal for a level: the cells that can be searched on foot, split into areas of about `maxMinutes` of one
 * team (`splitByBlocks`), each with its outline, how much it holds, how long it takes and where it lies. Pure: the
 * caller loads the cells and the barriers, and saves nothing.
 */
export function proposeAreas(input: ProposalInput): AreaSplitResponse {
  const cellArea = probabilityCellArea(input.cellSizeMeters);
  const byKey = new Map(input.cells.map((cell) => [`${cell.q},${cell.r}`, cell]));
  const searchable: BlockCell[] = [];
  const closed: HexCell[] = [];
  for (const cell of input.cells) {
    const cost = scanMinutesOf({
      areaSquareMeters: cellArea,
      landCover: cell.landCover,
      slopeMeanDeg: cell.slopeMeanDeg,
    });
    const own = { q: cell.q, r: cell.r };
    if (cost === null) closed.push(own);
    else searchable.push({ cell: own, probability: cell.p, cost, built: cell.landCover === 'built' });
  }
  const unsearchable = closed.length;
  const cap = capOf(
    input.maxMinutes,
    searchable.map((cell) => cell.cost),
  );
  const split = splitByBlocks({
    origin: input.origin,
    size: input.cellSizeMeters,
    cells: searchable,
    closed,
    lines: input.lines ?? [],
    buildings: input.buildings,
    held: input.held,
    cap,
    teams: input.teams,
  });
  const areas = split.flatMap((area): AreaSplitArea[] => {
    const { polygon } = area;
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
        steepShare: round(steep.length / Math.max(1, area.cells.length), 2),
        // Rounded up, so a few cells without data still show.
        unmappedShare: Math.ceil((unmapped.length / Math.max(1, area.cells.length)) * 100) / 100,
        oversized: area.cost > cap * 1.25,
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
