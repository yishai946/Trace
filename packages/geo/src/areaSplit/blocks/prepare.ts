import type { HexCell } from '../../hexGrid';
import type { LngLatPolygon } from '../../simplify';
import type { LngLat } from '../../types';
import { Grid, hexAtMeters, type Frame } from './grid';
import { within } from './label';
import { countPoints, fillRings, markLines, type BlockLine } from './rasterize';

/** A cell of the zone that can be searched, and what it holds. */
export type { BlockLine } from './rasterize';

export interface BlockCell {
  cell: HexCell;
  probability: number;
  cost: number;
  /** Built-up ground, for when the map has no buildings to say so. */
  built?: boolean;
}

export interface BlockInput {
  /** The origin and circumradius (meters) of the hex grid the cells belong to. */
  origin: LngLat;
  size: number;
  cells: readonly BlockCell[];
  /** Cells of the zone that cannot be searched (water, too steep): no area takes their ground. */
  closed?: readonly HexCell[];
  /** Roads, tracks and streams: the borders between areas. */
  lines: readonly BlockLine[];
  /** The middle of each building: where many stand close, the ground is built-up and an area keeps to one side of it. */
  buildings?: readonly LngLat[];
  /** Areas the mission already has: no new area takes their ground. */
  held?: readonly LngLatPolygon[];
  /** The most search time one area should hold. */
  cap: number;
  /** The most areas wanted. */
  teams?: number;
  /** An area below this part of the cap is joined to a neighbor. */
  minFraction?: number;
}

/** What the raster holds about the zone. */
export interface Raster {
  frame: Frame;
  /** The index of the cell (1 up, into `cells`) at each pixel, or 0. */
  cellAt: Grid;
  /** 1 where the pixel is in the zone itself. */
  zone: Grid;
  /** 1 where an area may take the pixel: the zone and a margin round it, minus the ground that is closed or held. */
  available: Grid;
  /** The rank of the line that runs through the pixel, or 0. */
  lines: Grid;
  /** 1 for built-up ground. */
  kinds: Grid;
  probability: Float64Array;
  cost: Float64Array;
}

const SQRT3 = Math.sqrt(3);
const MAX_PIXELS = 600_000;
/** How far past the zone an area may reach to finish on a natural line: part of a cell, and never past this. */
const SPILL_CELLS = 0.8;
const SPILL_METERS = 300;
/** Buildings within this many meters make the ground built-up, when at least `BUILT_COUNT` of them stand there. */
const BUILT_RADIUS_METERS = 60;
const BUILT_COUNT = 6;

/** The raster's frame: the cells with a margin, in pixels sized to the cells and kept to a number of pixels that is light. */
function frameOf({ origin, size, cells }: BlockInput, margin: number): Frame {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { cell } of cells) {
    const [x, y] = [size * SQRT3 * (cell.q + cell.r / 2), size * 1.5 * cell.r];
    [minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)];
  }
  const reach = size + margin;
  let px = Math.min(25, Math.max(8, size / 8));
  const span = [maxX - minX + 2 * reach, maxY - minY + 2 * reach] as const;
  while ((span[0] / px) * (span[1] / px) > MAX_PIXELS) px *= 1.15;
  return {
    origin,
    px,
    minX: minX - reach,
    minY: minY - reach,
    width: Math.ceil(span[0] / px),
    height: Math.ceil(span[1] / px),
  };
}

/** Where buildings stand close together, as 1: a box count over `BUILT_RADIUS_METERS` of every pixel. */
function builtUp(frame: Frame, buildings: readonly LngLat[]): Grid {
  const counts = countPoints(frame, buildings);
  const { width, height } = counts;
  const reach = Math.max(1, Math.round(BUILT_RADIUS_METERS / frame.px));
  const sums = new Int32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y + 1) * (width + 1) + x + 1;
      sums[at] = counts.get(x, y) + (sums[at - 1] ?? 0) + (sums[at - width - 1] ?? 0) - (sums[at - width - 2] ?? 0);
    }
  }
  const sum = (x: number, y: number) =>
    sums[Math.min(height, Math.max(0, y)) * (width + 1) + Math.min(width, Math.max(0, x))] ?? 0;
  const built = new Grid(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const total =
        sum(x + reach + 1, y + reach + 1) -
        sum(x - reach, y + reach + 1) -
        sum(x + reach + 1, y - reach) +
        sum(x - reach, y - reach);
      built.set(x, y, total >= BUILT_COUNT ? 1 : 0);
    }
  }
  return built;
}

/** Puts the zone, the cells, the weights, the lines and the ground on one raster. */
export function rasterize(input: BlockInput): Raster {
  const { size, cells } = input;
  const margin = Math.min(SPILL_METERS, size * SPILL_CELLS);
  const frame = frameOf(input, margin);
  const index = new Map(cells.map(({ cell }, i) => [`${cell.q},${cell.r}`, i + 1]));
  const closed = new Set((input.closed ?? []).map(({ q, r }) => `${q},${r}`));
  const [cellAt, zone, shut] = [
    new Grid(frame.width, frame.height),
    new Grid(frame.width, frame.height),
    new Grid(frame.width, frame.height),
  ];
  const pixels = new Int32Array(cells.length + 1);
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const hex = hexAtMeters(frame.minX + (x + 0.5) * frame.px, frame.minY + (y + 0.5) * frame.px, size);
      const key = `${hex.q},${hex.r}`;
      const found = index.get(key) ?? 0;
      cellAt.set(x, y, found);
      shut.set(x, y, closed.has(key) ? 1 : 0);
      pixels[found] = (pixels[found] ?? 0) + 1;
    }
  }
  for (const polygon of input.held ?? []) fillRings(frame, polygon.coordinates, 1, shut);
  const [probability, cost] = [
    new Float64Array(frame.width * frame.height),
    new Float64Array(frame.width * frame.height),
  ];
  let zoneCost = 0;
  let zonePixels = 0;
  cellAt.data.forEach((found, at) => {
    const own = cells[found - 1];
    if (!own || shut.data[at] === 1) return;
    zone.data[at] = 1;
    probability[at] = own.probability / (pixels[found] || 1);
    cost[at] = own.cost / (pixels[found] || 1);
    zoneCost += cost[at] ?? 0;
    zonePixels += 1;
  });
  const near = within(zone, Math.ceil(margin / frame.px));
  const available = new Grid(frame.width, frame.height);
  const spillCost = zonePixels > 0 ? zoneCost / zonePixels : 0;
  near.data.forEach((near, at) => {
    available.data[at] = near === 1 && shut.data[at] !== 1 ? 1 : 0;
    if (near === 1 && zone.data[at] !== 1) cost[at] = spillCost;
  });
  const lines = new Grid(frame.width, frame.height);
  markLines(frame, input.lines, lines);
  const kinds = input.buildings?.length ? builtUp(frame, input.buildings) : new Grid(frame.width, frame.height);
  if (!input.buildings?.length) cellAt.data.forEach((found, at) => (kinds.data[at] = cells[found - 1]?.built ? 1 : 0));
  return { frame, cellAt, zone, available, lines, kinds, probability, cost };
}
