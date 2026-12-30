import { areaSquareMeters } from '../../geometry';
import type { HexCell } from '../../hexGrid';
import type { LngLatPolygon } from '../../simplify';
import { clipPolygon } from '../clip';
import { assemble, type Region } from './assemble';
import { cutLarge } from './bisect';
import { Grid, sidesOf } from './grid';
import { labelPieces } from './label';
import { outlinePolygons, removePinches } from './outline';
import { piecesOf } from './pieces';
import { rasterize, type BlockCell, type BlockInput, type Raster } from './prepare';

export type { BlockCell, BlockInput, BlockLine } from './prepare';

export interface BlockArea {
  polygon: LngLatPolygon;
  /** The cells of the zone that lie mostly in the area. */
  cells: HexCell[];
  probability: number;
  cost: number;
  /** 1 is the most worth searching first: the most probability for its size. */
  priority: number;
}

const DEFAULT_MIN_FRACTION = 0.25;

/** The pieces of ground between lines (and of one kind of ground), cut where one is too big for a team, numbered. */
function piecesOfGround(raster: Raster, cap: number): { labels: Grid; count: number } {
  const { available, lines, kinds, zone, cost } = raster;
  const open = new Grid(available.width, available.height);
  available.data.forEach((on, at) => (open.data[at] = on === 1 && lines.data[at] === 0 ? 1 : 0));
  const first = labelPieces(open, kinds);
  // A piece with no ground of the zone in it is only margin: no area is made of it.
  const inZone = new Set<number>();
  first.labels.data.forEach((label, at) => zone.data[at] === 1 && inZone.add(label));
  first.labels.data.forEach((label, at) => (open.data[at] = label > 0 && inZone.has(label) ? 1 : 0));
  const classes = cutLarge(first.labels, first.count, { cap, weight: cost, classes: kinds });
  return labelPieces(open, classes);
}

/** The line pixels beside the pixel `at` that no piece has yet and an area may take. */
function freeLinePixels(at: number, labels: Grid, raster: Raster): number[] {
  return sidesOf(at % labels.width, Math.floor(at / labels.width)).flatMap(([nx, ny]) => {
    const to = ny * labels.width + nx;
    const free = labels.inside(nx, ny) && labels.data[to] === 0;
    return free && raster.available.data[to] === 1 && raster.lines.data[to] !== 0 ? [to] : [];
  });
}

/** Gives each line pixel to the piece beside it, so the areas fill the ground with no gap along a road. */
function closeLines(labels: Grid, raster: Raster): void {
  let wave: number[] = [];
  labels.data.forEach((label, at) => label > 0 && wave.push(at));
  while (wave.length > 0) {
    const next: number[] = [];
    for (const at of wave) {
      for (const to of freeLinePixels(at, labels, raster)) {
        labels.data[to] = labels.data[at] ?? 0;
        next.push(to);
      }
    }
    wave = next;
  }
}

/** For each region, the cells that lie mostly in it. */
function cellsOfRegions(regions: Grid, raster: Raster, cells: readonly BlockCell[]): Map<number, HexCell[]> {
  const tally = new Map<number, Map<number, number>>();
  raster.cellAt.data.forEach((cell, at) => {
    const region = regions.data[at] ?? 0;
    if (cell === 0 || region === 0) return;
    const row = tally.get(cell) ?? new Map<number, number>();
    row.set(region, (row.get(region) ?? 0) + 1);
    tally.set(cell, row);
  });
  const result = new Map<number, HexCell[]>();
  for (const [cell, row] of tally) {
    const own = cells[cell - 1];
    const best = [...row].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    if (own && best) result.set(best[0], [...(result.get(best[0]) ?? []), own.cell]);
  }
  return result;
}

/**
 * Splits the zone into search areas made of real ground: the pieces between roads, tracks and streams (and between
 * built-up land and open land) are joined, by what lies against what, into areas of about one team's search time, and
 * a piece too big for a team is cut straight across. The cells only say how likely each piece is. The areas reach past
 * the zone only as far as the next line. The same input gives the same areas.
 */
export function splitByBlocks(input: BlockInput): BlockArea[] {
  if (input.cells.length === 0 || !(input.cap > 0)) return [];
  const raster = rasterize(input);
  const { labels, count } = piecesOfGround(raster, input.cap);
  closeLines(labels, raster);
  const { pieces, links } = piecesOf(labels, count, raster);
  const regions: Region[] = assemble(pieces, links, {
    cap: input.cap,
    floor: input.cap * (input.minFraction ?? DEFAULT_MIN_FRACTION),
    limit: input.teams && input.teams > 0 ? Math.floor(input.teams) : Infinity,
  });
  const regionOf = new Int32Array(count + 1);
  regions.forEach((region, index) => region.pieces.forEach((piece) => (regionOf[piece] = index + 1)));
  const grid = new Grid(labels.width, labels.height);
  labels.data.forEach((label, at) => (grid.data[at] = regionOf[label] ?? 0));
  removePinches(grid);
  const outlines = outlinePolygons(grid, raster.frame, raster.frame.px * 1.3);
  const cells = cellsOfRegions(grid, raster, input.cells);
  const value = (region: Region) => (region.cost > 0 ? region.probability / region.cost : region.probability);
  const ranked = regions
    .map((region, index) => ({ region, polygon: outlines.get(index + 1), cells: cells.get(index + 1) ?? [] }))
    .sort((a, b) => value(b.region) - value(a.region));
  // The raster's squares are not the existing areas' edges: whatever reaches into one is cut away.
  const clear = (polygon: LngLatPolygon | undefined) =>
    (input.held ?? []).reduce<LngLatPolygon | null>(
      (left, held) => (left ? clipPolygon(left, held) : null),
      polygon ?? null,
    );
  return ranked
    .flatMap(({ region, polygon, cells: own }) => {
      const free = clear(polygon);
      if (!free || !polygon) return [];
      // What the cut took away is no longer in the area: its probability and search time shrink with its ground.
      const kept = Math.min(1, areaSquareMeters(free) / Math.max(1, areaSquareMeters(polygon)));
      return [
        { polygon: free, cells: own, probability: region.probability * kept, cost: region.cost * kept, priority: 0 },
      ];
    })
    .map((one, index) => ({ ...one, priority: index + 1 }));
}
