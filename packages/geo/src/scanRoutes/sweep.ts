import { insideRings, intervalsAt, type Xy } from './planar';

/** A run of the walk with no jump in it. */
export type Part = Xy[];

/** The stripes of the polygon: evenly spaced lines across it, at most `spacing` apart, half a step from each edge. */
export function stripeLines(rings: readonly Xy[][], spacing: number): number[] {
  const ys = rings.flat().map((p) => p.y);
  const low = Math.min(...ys);
  const high = Math.max(...ys);
  const count = Math.max(1, Math.ceil((high - low) / spacing));
  const step = (high - low) / count;
  return Array.from({ length: count }, (_, k) => low + step * (k + 0.5));
}

/** Ground the walk must not enter, e.g. water or a cliff (#974). */
export type Blocked = (point: Xy) => boolean;

/** How finely a stripe is checked for blocked ground, meters. */
const CHECK_METERS = 2;

/**
 * Where the line `y` is inside the polygon and not blocked, as intervals `[from, to]` along `x`. A blocked stretch
 * splits a crossing in two, each a run of its own, so no stripe enters blocked ground.
 */
export function openIntervals(rings: readonly Xy[][], y: number, blocked?: Blocked): [number, number][] {
  const inside = intervalsAt(rings, y);
  if (!blocked) return inside;
  return inside.flatMap(([from, to]) => {
    const open: [number, number][] = [];
    const count = Math.max(1, Math.ceil((to - from) / CHECK_METERS));
    let start: number | null = null;
    let previous = from;
    for (let i = 0; i <= count; i += 1) {
      const x = from + ((to - from) * i) / count;
      const free = !blocked({ x, y });
      if (free && start === null) start = x;
      if (!free && start !== null) {
        open.push([start, previous]);
        start = null;
      }
      previous = x;
    }
    if (start !== null) open.push([start, to]);
    return open.filter(([a, b]) => b - a > 1e-6);
  });
}

/** Whether the straight move between two points stays inside and clear, checked every meter or so. */
function insideAlong(rings: readonly Xy[][], from: Xy, to: Xy, blocked?: Blocked): boolean {
  const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    if (!insideRings(rings, point) || blocked?.(point)) return false;
  }
  return true;
}

interface Chain {
  part: Part;
  /** The stripe and interval the chain last walked, and which end it stopped at. */
  line: number;
  interval: [number, number];
  endsHigh: boolean;
}

/** Walks one more stripe from where the chain stopped, if a move along x and across to it stays inside. */
function extend(
  rings: readonly Xy[][],
  chain: Chain,
  next: { line: number; y: number; interval: [number, number] },
  blocked?: Blocked,
) {
  const { line, y } = next;
  const [from, to] = next.interval;
  const [prevFrom, prevTo] = chain.interval;
  if (Math.min(prevTo, to) <= Math.max(prevFrom, from)) return false;
  const x = chain.endsHigh ? Math.min(prevTo, to) : Math.max(prevFrom, from);
  const last = chain.part.at(-1);
  if (!last || !insideAlong(rings, { x, y: last.y }, { x, y }, blocked)) return false;
  // Back along the stripe just walked to a point above the next one, across, then the whole next stripe.
  chain.part.push({ x, y: last.y }, { x, y });
  if (chain.endsHigh) chain.part.push({ x: to, y }, { x: from, y });
  else chain.part.push({ x: from, y }, { x: to, y });
  chain.endsHigh = !chain.endsHigh;
  chain.line = line;
  chain.interval = [from, to];
  return true;
}

/**
 * The back-and-forth walk over the stripes (boustrophedon), in the order the stripes come. A stripe the polygon
 * splits in two (a bay, a hole) starts a run of its own, so no move leaves the polygon: the walk is a list of runs.
 */
export function sweep(rings: readonly Xy[][], lines: readonly number[], blocked?: Blocked): Part[] {
  const chains: Chain[] = [];
  lines.forEach((y, line) => {
    const open = chains.filter((chain) => chain.line === line - 1);
    for (const interval of openIntervals(rings, y, blocked)) {
      const chain = open.find((c) => c.line === line - 1 && extend(rings, c, { line, y, interval }, blocked));
      if (chain) continue;
      const [from, to] = interval;
      chains.push({
        part: [
          { x: from, y },
          { x: to, y },
        ],
        line,
        interval,
        endsHigh: true,
      });
    }
  });
  return chains.map((chain) => chain.part);
}
