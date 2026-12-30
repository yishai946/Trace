import type { LngLat } from '../../types';
import type { LngLatPolygon } from '../../simplify';
import { cornerMeters, fromMeters, type Frame, type Grid } from './grid';

type Point = [number, number];

/** One run of the border between two regions, from one corner where three meet (or a loop) to the next. */
interface Arc {
  start: number;
  end: number;
  points: Point[];
}

/** Douglas-Peucker over a run of points: keeps the ends and every point farther than `tolerance` from the line. */
function simplifyRun(points: readonly Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  for (let range = stack.pop(); range; range = stack.pop()) {
    const [from, to] = range;
    const [a, b] = [points[from], points[to]];
    if (!a || !b) continue;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dy) || 1;
    let [far, at] = [0, -1];
    for (let i = from + 1; i < to; i++) {
      const p = points[i];
      const distance = p ? Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / length : 0;
      if (distance > far) [far, at] = [distance, i];
    }
    if (far <= tolerance || at < 0) continue;
    keep[at] = 1;
    stack.push([from, at], [at, to]);
  }
  return points.filter((_, i) => keep[i] === 1);
}

function simplifyArc(points: readonly Point[], tolerance: number): Point[] {
  const [first, last] = [points[0], points[points.length - 1]];
  if (first && last && first[0] === last[0] && first[1] === last[1] && points.length > 4) {
    const mid = Math.floor(points.length / 2);
    return [
      ...simplifyRun(points.slice(0, mid + 1), tolerance).slice(0, -1),
      ...simplifyRun(points.slice(mid), tolerance),
    ];
  }
  return simplifyRun(points, tolerance);
}

/**
 * Fills the corners where a region touches itself only diagonally (a ring that touches itself is not a polygon): the
 * pixel that would join the two is given to the region, a pixel's worth of ground moved from a neighbor or from outside.
 */
export function removePinches(regions: Grid): void {
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let y = 0; y < regions.height - 1; y++) {
      for (let x = 0; x < regions.width - 1; x++) changed = fillPinch(regions, x, y) || changed;
    }
    if (!changed) return;
  }
}

/** Fills the pinch at the corner of the four pixels with (x, y) at the south-west, if there is one. */
function fillPinch(regions: Grid, x: number, y: number): boolean {
  const [sw, se, nw, ne] = [regions.get(x, y), regions.get(x + 1, y), regions.get(x, y + 1), regions.get(x + 1, y + 1)];
  if (sw !== 0 && sw === ne && se !== sw && nw !== sw) regions.set(x, y + 1, sw);
  else if (se !== 0 && se === nw && sw !== se && ne !== se) regions.set(x, y, se);
  else return false;
  return true;
}

/** The border segments as arcs, for every pair of regions (the outside is region 0) with the lower number on the left. */
class Borders {
  private readonly junctions = new Map<number, boolean>();
  private readonly stride: number;

  constructor(
    private readonly regions: Grid,
    private readonly frame: Frame,
  ) {
    this.stride = regions.width + 1;
  }

  private vertex = (vx: number, vy: number) => vy * this.stride + vx;

  /** A corner where three regions meet, or two meet side to side in a checkerboard. */
  private isJunction(vx: number, vy: number): boolean {
    const id = this.vertex(vx, vy);
    const known = this.junctions.get(id);
    if (known !== undefined) return known;
    const [sw, se, nw, ne] = [
      this.regions.get(vx - 1, vy - 1),
      this.regions.get(vx, vy - 1),
      this.regions.get(vx - 1, vy),
      this.regions.get(vx, vy),
    ];
    const result = new Set([sw, se, nw, ne]).size >= 3 || (sw === ne && se === nw && sw !== se);
    this.junctions.set(id, result);
    return result;
  }

  /** The border edges of one pixel, as `[left region, right region, from corner, to corner]`, the pixel's region on the left. */
  private pixelEdges(x: number, y: number): [number, number, number, number][] {
    const a = this.regions.get(x, y);
    const sides: [number, number, number, number][] = [
      [x + 1, y, this.vertex(x + 1, y), this.vertex(x + 1, y + 1)],
      [x - 1, y, this.vertex(x, y + 1), this.vertex(x, y)],
      [x, y + 1, this.vertex(x + 1, y + 1), this.vertex(x, y + 1)],
      [x, y - 1, this.vertex(x, y), this.vertex(x + 1, y)],
    ];
    return sides.flatMap(([nx, ny, from, to]): [number, number, number, number][] => {
      const b = this.regions.get(nx, ny);
      return b !== a && (b === 0 || a < b) ? [[a, b, from, to]] : [];
    });
  }

  /** Every border edge: between two regions it is taken from the pixel of the lower number, so each is listed once. */
  private edges(): [number, number, number, number][] {
    const found: [number, number, number, number][] = [];
    for (let y = 0; y < this.regions.height; y++) {
      for (let x = 0; x < this.regions.width; x++) {
        if (this.regions.get(x, y) !== 0) found.push(...this.pixelEdges(x, y));
      }
    }
    return found;
  }

  private point(id: number): Point {
    const [vx, vy] = [id % this.stride, Math.floor(id / this.stride)];
    return cornerMeters(this.frame, vx, vy);
  }

  /** The arcs of one pair of regions: the edges between them chained from corner to corner. */
  private chain(edges: readonly [number, number][], tolerance: number): Arc[] {
    const leaving = new Map<number, number[]>();
    edges.forEach(([from], index) => leaving.set(from, [...(leaving.get(from) ?? []), index]));
    const used = new Set<number>();
    const corner = (id: number) => this.isJunction(id % this.stride, Math.floor(id / this.stride));
    const walk = (first: number): Arc => {
      const [start = 0, firstEnd = 0] = edges[first] ?? [];
      const ids = [start, firstEnd];
      used.add(first);
      for (let id = firstEnd; !corner(id) && id !== start;) {
        const next = leaving.get(id)?.find((index) => !used.has(index));
        const edge = next === undefined ? undefined : edges[next];
        if (next === undefined || !edge) break;
        used.add(next);
        id = edge[1];
        ids.push(id);
      }
      const points = simplifyArc(
        ids.map((id) => this.point(id)),
        tolerance,
      );
      return { start, end: ids[ids.length - 1] ?? start, points };
    };
    const arcs: Arc[] = [];
    edges.forEach(([from], index) => corner(from) && arcs.push(walk(index)));
    edges.forEach((_, index) => !used.has(index) && arcs.push(walk(index)));
    return arcs;
  }

  /** For each region, the arcs along it with the region on the left, ready to chain into rings. */
  arcsByRegion(tolerance: number): Map<number, Arc[]> {
    const groups = new Map<string, [number, number][]>();
    for (const [a, b, from, to] of this.edges()) {
      const key = `${a},${b}`;
      groups.set(key, [...(groups.get(key) ?? []), [from, to]]);
    }
    const byRegion = new Map<number, Arc[]>();
    const add = (region: number, arc: Arc) => byRegion.set(region, [...(byRegion.get(region) ?? []), arc]);
    for (const [key, edges] of groups) {
      const [a = 0, b = 0] = key.split(',').map(Number);
      for (const arc of this.chain(edges, tolerance)) {
        add(a, arc);
        if (b !== 0) add(b, { start: arc.end, end: arc.start, points: [...arc.points].reverse() });
      }
    }
    return byRegion;
  }
}

const ringArea = (ring: readonly Point[]): number =>
  ring.reduce((sum, p, i) => {
    const q = ring[(i + 1) % ring.length] ?? p;
    return sum + (p[0] * q[1] - q[0] * p[1]) / 2;
  }, 0);

/** Whether the point is inside the ring (even-odd). */
function inRing(point: Point, ring: readonly Point[]): boolean {
  let inside = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] ?? a;
    if (a[1] > point[1] !== b[1] > point[1] && point[0] < a[0] + ((point[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
      inside = !inside;
  });
  return inside;
}

/** The arcs of a region joined end to start into rings (a closed run of points each). */
function ringsOf(arcs: readonly Arc[]): Point[][] {
  const unused = new Set(arcs);
  const rings: Point[][] = [];
  for (const first of arcs) {
    if (!unused.has(first)) continue;
    unused.delete(first);
    const ring: Point[] = [...first.points];
    for (let end = first.end; end !== first.start;) {
      const next = [...unused].find((arc) => arc.start === end);
      if (!next) break;
      unused.delete(next);
      ring.push(...next.points.slice(1));
      end = next.end;
    }
    const [head, tail] = [ring[0], ring[ring.length - 1]];
    if (head && tail && ring.length > 1 && head[0] === tail[0] && head[1] === tail[1]) ring.pop();
    rings.push(ring);
  }
  return rings;
}

/**
 * The polygon of every region of the raster (region numbers from 1; 0 is outside), as longitude and latitude. Borders
 * between two regions are drawn once and shared, so the areas neither overlap nor leave a gap; each border is
 * simplified by `tolerance` meters, which turns the pixel steps of a diagonal road into a straight line.
 */
export function outlinePolygons(regions: Grid, frame: Frame, tolerance: number): Map<number, LngLatPolygon> {
  const arcs = new Borders(regions, frame).arcsByRegion(tolerance);
  const toLngLat = (ring: readonly Point[]): LngLat[] => {
    const closed = [...ring, ring[0] ?? [0, 0]];
    return closed.map(([x, y]) => fromMeters(frame.origin, x, y));
  };
  const polygons = new Map<number, LngLatPolygon>();
  for (const [region, own] of arcs) {
    const rings = ringsOf(own).filter((ring) => ring.length >= 3);
    const outers = rings.filter((ring) => ringArea(ring) > 0).sort((a, b) => ringArea(b) - ringArea(a));
    const outer = outers[0];
    if (!outer) continue;
    const holes = rings.filter((ring) => ringArea(ring) < 0 && inRing(ring[0] ?? [0, 0], outer));
    polygons.set(region, { type: 'Polygon', coordinates: [toLngLat(outer), ...holes.map(toLngLat)] });
  }
  return polygons;
}
