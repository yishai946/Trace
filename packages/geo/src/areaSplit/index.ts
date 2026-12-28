import type { HexCell } from '../hexGrid';
import { buildGraph, byCell, hexDistance, type SplitCell, type SplitNode } from './graph';
import { growRegions, type GrowingRegion, type Owners } from './grow';

export { barrierKey, hexDistance, type SplitCell } from './graph';

export interface SplitOptions {
  /** The most search effort one area should hold: what one team finishes in a shift, in the unit of `cost`. */
  maxCost: number;
  /** The number of teams to split for: the cap becomes the total effort over it (never above `maxCost`), and the areas are joined until there are no more than this many (barriers can leave more). */
  teams?: number;
  /** Edges between touching cells that no area may cross (`barrierKey`): a road, a stream, a cliff. */
  barriers?: ReadonlySet<string>;
  /** Edges a region does not grow over, like a main road, but that a small region may be joined across (`barrierKey`). */
  softBarriers?: ReadonlySet<string>;
  /** An area with less than this part of the cap is joined to a neighbor. */
  minFraction?: number;
}

export interface SplitArea {
  cells: HexCell[];
  probability: number;
  cost: number;
  /** 1 is the most worth searching first: the most probability for its size. */
  priority: number;
}

const DEFAULT_MIN_FRACTION = 0.25;

/** The free cells joined to `start` through the graph, `start` included; their keys are added to `seen`. */
function reach(start: SplitNode, owners: Owners, seen: Set<string>): SplitNode[] {
  const piece = [start];
  seen.add(start.key);
  for (let i = 0; i < piece.length; i++) {
    const free = (piece[i]?.neighbors ?? []).filter((next) => !owners.has(next.key) && !seen.has(next.key));
    for (const next of free) {
      seen.add(next.key);
      piece.push(next);
    }
  }
  return piece;
}

/** The pieces of the cells that are free, each cell reaching the others through the graph. */
function components(nodes: readonly SplitNode[], owners: Owners): SplitNode[][] {
  const seen = new Set<string>();
  return nodes.flatMap((start) => (owners.has(start.key) || seen.has(start.key) ? [] : [reach(start, owners, seen)]));
}

/** True when no neighbor of the cell is more probable (a tie goes to the cell that comes first): a peak of the heat map. */
function isPeak(node: SplitNode): boolean {
  return node.neighbors.every(
    (next) =>
      next.probability < node.probability ||
      (next.probability === node.probability && byCell(node.cell, next.cell) < 0),
  );
}

const moreProbable = (a: SplitNode, b: SplitNode) => b.probability - a.probability || byCell(a.cell, b.cell);

/** Adds cells to `seeds` from `ranked`, in order, while they are at least `apart` steps from every seed. */
function addApart(seeds: SplitNode[], ranked: readonly SplitNode[], count: number, apart: number): void {
  for (const node of ranked) {
    if (seeds.length >= count) return;
    if (!seeds.includes(node) && seeds.every((seed) => hexDistance(seed.cell, node.cell) >= apart)) seeds.push(node);
  }
}

/** Seeds for `count` regions in a piece: the peaks of the heat map first, then the most probable cells, kept apart. */
function pickSeeds(piece: readonly SplitNode[], count: number): SplitNode[] {
  const ranked = [...piece].sort(moreProbable);
  const peaks = ranked.filter(isPeak);
  const seeds: SplitNode[] = [];
  for (let apart = Math.max(1, Math.floor(Math.sqrt(piece.length / count / 3))); apart >= 1; apart--) {
    addApart(seeds, peaks, count, apart);
    addApart(seeds, ranked, count, apart);
    if (seeds.length >= count) break;
  }
  return seeds;
}

/** The regions touching `region` through `links`, the lightest first. */
function touchingRegions(
  region: GrowingRegion,
  owners: Owners,
  alive: ReadonlySet<GrowingRegion>,
  links: (node: SplitNode) => SplitNode[],
): GrowingRegion[] {
  const others = region.nodes.flatMap((node) => links(node).map((next) => owners.get(next.key)));
  const touching = new Set(
    others.filter((other): other is GrowingRegion => !!other && other !== region && alive.has(other)),
  );
  return [...touching].sort((a, b) => a.cost - b.cost);
}

/** The regions that touch `region`: those of the same kind of ground first, then across a soft edge, the lightest first. */
function neighborRegions(region: GrowingRegion, owners: Owners, alive: ReadonlySet<GrowingRegion>): GrowingRegion[] {
  const same = touchingRegions(region, owners, alive, (node) => node.neighbors);
  const across = touchingRegions(region, owners, alive, (node) => node.across).filter((other) => !same.includes(other));
  return [...same, ...across];
}

/** Joins `small` to a neighbor: the lightest one it fits in under `cap`, or else the lightest. */
function joinNeighbor(small: GrowingRegion, owners: Owners, alive: Set<GrowingRegion>, cap: number): boolean {
  const neighbors = neighborRegions(small, owners, alive);
  const target = neighbors.find((other) => other.cost + small.cost <= cap) ?? neighbors[0];
  if (!target) return false;
  for (const node of small.nodes) owners.set(node.key, target);
  target.nodes.push(...small.nodes);
  target.cost += small.cost;
  alive.delete(small);
  return true;
}

/**
 * Joins each region below `floor` to a neighbor, the smallest first, and then, while there are more regions than
 * `limit`, the smallest region that touches another. A region that touches none (cut off by barriers) stays.
 */
interface Merge {
  cap: number;
  floor: number;
  limit: number;
}

function absorbSmall(regions: GrowingRegion[], owners: Owners, { cap, floor, limit }: Merge) {
  const alive = new Set(regions);
  for (const small of [...regions].sort((a, b) => a.cost - b.cost)) {
    if (small.cost >= floor && alive.size <= limit) break;
    if (small.cost < floor || alive.size > limit) joinNeighbor(small, owners, alive, cap);
  }
  return regions.filter((region) => alive.has(region));
}

/**
 * Splits an area into search areas: connected regions grown from the most probable cells, each holding about one team's
 * effort, never joined across a barrier. The same input gives the same areas. The caller leaves out the cells already
 * searched or held by another area, and draws the outline of each result (`hexRegionRings`).
 */
export function splitIntoAreas(cells: readonly SplitCell[], options: SplitOptions): SplitArea[] {
  const graph = buildGraph(cells, options.barriers ?? new Set(), options.softBarriers);
  const nodes = [...graph.values()];
  const total = nodes.reduce((sum, node) => sum + node.cost, 0);
  if (nodes.length === 0 || !(options.maxCost > 0)) return [];
  const shared = options.teams && options.teams > 0 ? total / options.teams : options.maxCost;
  const cap = shared > 0 ? Math.min(options.maxCost, shared) : options.maxCost;
  const owners: Owners = new Map();
  let regions: GrowingRegion[] = [];
  for (let pieces = components(nodes, owners); pieces.length > 0; pieces = components(nodes, owners)) {
    for (const piece of pieces) {
      const cost = piece.reduce((sum, node) => sum + node.cost, 0);
      const seeds = pickSeeds(piece, Math.max(1, Math.ceil(cost / cap)));
      regions = regions.concat(growRegions(seeds, owners, cap));
    }
  }
  const limit = options.teams && options.teams > 0 ? Math.floor(options.teams) : Infinity;
  regions = absorbSmall(regions, owners, { cap, floor: cap * (options.minFraction ?? DEFAULT_MIN_FRACTION), limit });
  const areas = regions.map((region) => ({
    cells: region.nodes.map((node) => node.cell),
    probability: region.nodes.reduce((sum, node) => sum + node.probability, 0),
    cost: region.cost,
    priority: 0,
  }));
  const minCell = (area: SplitArea) => [...area.cells].sort(byCell)[0] ?? { q: 0, r: 0 };
  // The most worth searching first: the most probability for the time one team needs.
  const value = (area: SplitArea) => (area.cost > 0 ? area.probability / area.cost : area.probability);
  areas.sort((a, b) => value(b) - value(a) || byCell(minCell(a), minCell(b)));
  return areas.map((area, index) => ({ ...area, priority: index + 1 }));
}

export { hexRegionPolygons } from './polygons';
export { IMPASSABLE_SLOPE_DEGREES, SEARCH_SPEED_METERS_PER_MINUTE, scanMinutesOf, slopeEffort } from './scanCost';

export { mergePolygons } from './merge';
export { clipPolygon } from './clip';
export { snapAreas, snapToLines } from './snap';
