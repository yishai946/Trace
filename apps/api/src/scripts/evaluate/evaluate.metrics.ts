import { distanceMeters, hexCenter, hexOfPointAtSize, cellKey, type HexCell, type LngLat } from '@trace/geo';

export interface MapCell {
  cell: HexCell;
  p: number;
}

export interface MapGeometry {
  origin: LngLat;
  cellSizeMeters: number;
  cellAreaSquareMeters: number;
}

/** The levels of the map's containment areas, as the Command legend shows them. */
export const CONTAINMENT_LEVELS = [0.25, 0.5, 0.75, 0.95] as const;

export interface Location {
  /** False when the point is outside the area the map covers. */
  inRange: boolean;
  /** Share (0 to 1) of the mapped area that is ranked above the cell, the cell itself and tied cells counted half. */
  percentile: number | null;
  /** Square kilometers to search, in the map's order, before reaching the cell (the cell's own half included). */
  areaKm2: number | null;
  /** The probability held by the cells ranked above it. */
  massAbove: number | null;
  /** The smallest containment level whose area holds the cell; null when it is above 95% or out of range. */
  level: (typeof CONTAINMENT_LEVELS)[number] | null;
}

const OUT: Location = { inRange: false, percentile: null, areaKm2: null, massAbove: null, level: null };

/**
 * Where a found point falls in a probability map. With `toleranceMeters` above 0 the best ranked cell whose middle is
 * within that distance of the point stands for it, since the points of the cases are only approximate.
 */
export function locate(cells: readonly MapCell[], geometry: MapGeometry, point: LngLat, toleranceMeters = 0): Location {
  const byKey = new Map(cells.map((entry) => [cellKey(entry.cell), entry]));
  const candidates =
    toleranceMeters > 0
      ? cells.filter(
          (entry) =>
            distanceMeters(point, hexCenter(geometry.origin, entry.cell, geometry.cellSizeMeters)) <= toleranceMeters,
        )
      : [byKey.get(cellKey(hexOfPointAtSize(geometry.origin, point, geometry.cellSizeMeters)))].flatMap(
          (entry) => entry ?? [],
        );
  const target = candidates.reduce<MapCell | null>(
    (best, entry) => (best === null || entry.p > best.p ? entry : best),
    null,
  );
  if (!target) return OUT;
  let [above, tied, massAbove] = [0, 0, 0];
  for (const { p } of cells) {
    if (p > target.p) {
      above += 1;
      massAbove += p;
    } else if (p === target.p) tied += 1;
  }
  const scanned = above + tied / 2;
  return {
    inRange: true,
    percentile: scanned / cells.length,
    areaKm2: (scanned * geometry.cellAreaSquareMeters) / 1e6,
    massAbove,
    level: CONTAINMENT_LEVELS.find((level) => massAbove < level - 1e-12) ?? null,
  };
}
