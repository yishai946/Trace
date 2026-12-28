import type { HexCell } from '../hexGrid';
import { buildGraph, hexDistance, type SplitCell, type SplitNode } from './graph';
import { growRegions, type GrowingRegion, type Owners } from './grow';

export { edgeKey, type SplitCell } from './graph';

export interface SplitOptions {
  /** The most search effort one area should hold: what one team finishes in a shift, in the unit of `cost`. */
  maxCost: number;
  /** The number of teams to split for; the cap becomes the total effort over it, never above `maxCost`. */
  teams?: number;
  /** Edges between touching cells that no area may cross (`edgeKey`): a road, a stream, a cliff. */
  barriers?: ReadonlySet<string>;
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

/** Seeds for `count` regions in a piece: the most probable cells, kept apart so the regions do not start crowded. */
function pickSeeds(piece: readonly SplitNode[], count: number): SplitNode[] {
  const ranked = [...piece].sort((a, b) => b.probability - a.probability || (a.key < b.key ? -1 : 1));
  for (let apart = Math.max(1, Math.floor(Math.sqrt(piece.length / count / 3))); apart >= 1; apart--) {
    const seeds: SplitNode[] = [];
    for (const node of ranked) {
      if (seeds.length === count) break;
      if (seeds.every((seed) => hexDistance(seed.cell, node.cell) >= apart)) seeds.push(node);
    }
    if (seeds.length === count || apart === 1) return seeds;
  }
  return ranked.slice(0, count);
}

/** The neighboring region with the least cost, or null when the region touches none. */
function lightestNeighbor(region: GrowingRegion, owners: Owners, alive: ReadonlySet<GrowingRegion>) {
  const others = region.nodes
    .flatMap((node) => node.neighbors.map((next) => owners.get(next.key)))
    .filter((other): other is GrowingRegion => other !== undefined && other !== region && alive.has(other));
  return others.reduce<GrowingRegion | null>(
    (best, other) => (best === null || other.cost < best.cost ? other : best),
    null,
  );
}

/** Joins each region too small to be worth a team to the neighbor with the least cost, the smallest first. */
function absorbSmall(regions: GrowingRegion[], owners: Owners, floor: number): GrowingRegion[] {
  const alive = new Set(regions);
  for (const small of [...regions].sort((a, b) => a.cost - b.cost)) {
    if (small.cost >= floor) break;
    const target = lightestNeighbor(small, owners, alive);
    if (!target) continue;
    for (const node of small.nodes) owners.set(node.key, target);
    target.nodes.push(...small.nodes);
    target.cost += small.cost;
    alive.delete(small);
  }
  return regions.filter((region) => alive.has(region));
}

/**
 * Splits an area into search areas: connected regions grown from the most probable cells, each holding about one team's
 * effort, never joined across a barrier. The same input gives the same areas. The caller leaves out the cells already
 * searched or held by another area, and draws the outline of each result (`hexRegionRings`).
 */
export function splitIntoAreas(cells: readonly SplitCell[], options: SplitOptions): SplitArea[] {
  const graph = buildGraph(cells, options.barriers ?? new Set());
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
  regions = absorbSmall(regions, owners, cap * (options.minFraction ?? DEFAULT_MIN_FRACTION));
  const areas = regions.map((region) => ({
    cells: region.nodes.map((node) => node.cell),
    probability: region.nodes.reduce((sum, node) => sum + node.probability, 0),
    cost: region.cost,
    priority: 0,
  }));
  const density = (area: SplitArea) => area.probability / area.cells.length;
  areas.sort((a, b) => density(b) - density(a));
  return areas.map((area, index) => ({ ...area, priority: index + 1 }));
}
