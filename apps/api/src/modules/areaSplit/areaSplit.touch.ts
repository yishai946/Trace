import { hexCenter, hexCorners, isInsidePolygon, type HexCell, type LngLat, type LngLatPolygon } from '@trace/geo';

/**
 * Whether a cell and an area share ground: the middle or a corner of the cell lies in the area, or a corner of the area
 * lies in the cell. A coarse cell is wide, so the middle alone would let one that overlaps an area slip through.
 */
export function cellTouches(area: LngLatPolygon, origin: LngLat, cell: HexCell, size: number): boolean {
  const corners = hexCorners(origin, cell, size);
  if ([hexCenter(origin, cell, size), ...corners].some((point) => isInsidePolygon(point, area))) return true;
  const hex: LngLatPolygon = { type: 'Polygon', coordinates: [[...corners, ...corners.slice(0, 1)]] };
  return (area.coordinates[0] ?? []).some((point) => isInsidePolygon(point, hex));
}
