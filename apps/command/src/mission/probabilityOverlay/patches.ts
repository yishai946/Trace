import { cellKey, hexRegionRings, smoothHexRegion, type HexCell } from '@trace/geo';
import type { MapPatch } from '@trace/map';
import type { ProbabilityMap } from '@trace/schemas';

const SIDES: readonly HexCell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

/** The area of one hexagon of a grid of circumradius `size`, in square meters. */
const hexArea = (size: number) => ((3 * Math.sqrt(3)) / 2) * size ** 2;

/**
 * The band of each cell: 0 inside the smallest Containment line, 1 between it and the next, and so on; the last band is
 * outside every line. A band is read from the same smoothed regions the lines are drawn around (holes filled, islands
 * dropped), so what the area check marks is what the outlines show.
 */
function bandsOf(map: ProbabilityMap): { bands: Map<string, number>; count: number } {
  const lines = map.containment
    .flatMap((line) => (line.minProbability === null ? [] : [{ level: line.level, min: line.minProbability }]))
    .sort((a, b) => a.level - b.level);
  const regions = lines.map(
    ({ min }) => new Set(smoothHexRegion(map.cells.filter((cell) => cell.p >= min)).map(cellKey)),
  );
  const bands = new Map<string, number>();
  for (const cell of map.cells) {
    const key = cellKey(cell);
    const inside = regions.findIndex((region) => region.has(key));
    bands.set(key, inside < 0 ? lines.length : inside);
  }
  return { bands, count: lines.length + 1 };
}

type Cell = ProbabilityMap['cells'][number];

/** A piece of fewer cells than this has no total worth showing: it joins the neighboring area it touches most. */
const MIN_AREA_CELLS = 6;

const neighborKeys = (cell: HexCell) => SIDES.map((side) => cellKey({ q: cell.q + side.q, r: cell.r + side.r }));

/** The pieces of the map: connected cells of one band. */
function piecesOf(cells: Cell[], bands: Map<string, number>): Cell[][] {
  const byKey = new Map(cells.map((cell) => [cellKey(cell), cell]));
  const seen = new Set<string>();
  const pieces: Cell[][] = [];
  for (const start of cells) {
    if (seen.has(cellKey(start))) continue;
    const piece = [start];
    seen.add(cellKey(start));
    for (let index = 0; index < piece.length; index++) {
      const cell = piece[index];
      const keys = (cell ? neighborKeys(cell) : []).filter(
        (key) => !seen.has(key) && bands.get(key) === bands.get(cellKey(start)),
      );
      piece.push(
        ...keys.flatMap((key) => {
          seen.add(key);
          const next = byKey.get(key);
          return next ? [next] : [];
        }),
      );
    }
    pieces.push(piece);
  }
  return pieces;
}

/** Moves the cells of `piece` into `target`. */
function moveInto(target: Cell[], piece: Cell[], pieceOfKey: Map<string, Cell[]>): void {
  for (const cell of piece) {
    target.push(cell);
    pieceOfKey.set(cellKey(cell), target);
  }
}

/** Joins each piece under `MIN_AREA_CELLS` cells to the neighboring piece it shares the most edges with, smallest first. */
function mergedSmall(pieces: Cell[][]): Cell[][] {
  const pieceOfKey = new Map<string, Cell[]>();
  for (const piece of pieces) for (const cell of piece) pieceOfKey.set(cellKey(cell), piece);
  const gone = new Set<Cell[]>();
  const small = pieces.filter((piece) => piece.length < MIN_AREA_CELLS).sort((a, b) => a.length - b.length);
  for (const piece of small) {
    const touching = new Map<Cell[], number>();
    for (const key of piece.flatMap(neighborKeys)) {
      const other = pieceOfKey.get(key);
      if (other && other !== piece) touching.set(other, (touching.get(other) ?? 0) + 1);
    }
    const target = [...touching.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!target) continue;
    moveInto(target, piece, pieceOfKey);
    gone.add(piece);
  }
  return pieces.filter((piece) => !gone.has(piece));
}

/**
 * The areas of the probability map for the area check: the connected cells between the same two Containment lines,
 * each with the probability it holds in all, its size and its outline. A sliver of a few cells is part of the area
 * beside it, so that no area is announced with a number of a few thousandths. Returns each cell's area, and the areas.
 */
export function probabilityPatches(map: ProbabilityMap): { patchOf: Map<string, number>; patches: MapPatch[] } {
  const { bands } = bandsOf(map);
  const patchOf = new Map<string, number>();
  const patches = mergedSmall(piecesOf(map.cells, bands)).map((piece, id): MapPatch => {
    for (const cell of piece) patchOf.set(cellKey(cell), id);
    return {
      id,
      p: piece.reduce((sum, cell) => sum + cell.p, 0),
      areaSquareMeters: piece.length * hexArea(map.cellSizeMeters),
      rings: hexRegionRings(map.origin, piece, map.cellSizeMeters),
    };
  });
  return { patchOf, patches };
}
