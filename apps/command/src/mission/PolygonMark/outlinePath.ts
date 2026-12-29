import type { LngLatPolygon } from '@trace/geo';

/** The side of the icon's square view box, and the margin that keeps the stroke inside it. */
const BOX = 24;
const MARGIN = 2;

/**
 * The area's real boundary as an SVG path that fills the icon, north up and in proportion: a degree of longitude is
 * shortened by the latitude, so the shape reads as it does on the map.
 */
export function outlinePath(geometry: LngLatPolygon): string {
  const points = geometry.coordinates.flat();
  const latitude = points.reduce((sum, [, lat = 0]) => sum + lat, 0) / points.length;
  const squeeze = Math.cos((latitude * Math.PI) / 180);
  const xs = points.map(([lng = 0]) => lng * squeeze);
  const ys = points.map(([, lat = 0]) => lat);
  const west = Math.min(...xs);
  const north = Math.max(...ys);
  const width = Math.max(...xs) - west;
  const height = north - Math.min(...ys);
  const scale = (BOX - 2 * MARGIN) / Math.max(width, height, Number.EPSILON);
  const left = (BOX - width * scale) / 2;
  const top = (BOX - height * scale) / 2;
  const at = ([lng = 0, lat = 0]: number[]) =>
    `${(left + (lng * squeeze - west) * scale).toFixed(1)} ${(top + (north - lat) * scale).toFixed(1)}`;
  return geometry.coordinates.map((ring) => `M${ring.map(at).join('L')}Z`).join('');
}
