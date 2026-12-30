import { shortAreaName } from '@trace/domain';
import { areaSquareMeters, boundsOf, labelPoint } from '@trace/geo';
import type { FeatureCollection } from 'geojson';
import { formatSquareKm } from '../squareKm';
import type { MapPolygon } from '.';

/**
 * The pixels a polygon needs, in each direction, to hold its name moved off its middle. A style filter sees whole zooms
 * only, so a polygon framed to twice this always gets its name.
 */
const NAME_ROOM_PX = 120;
/** The width of the whole world in MapLibre, in pixels at zoom 0. */
const WORLD_PX = 512;

/** A latitude's place down the Web Mercator world, 0 to 1. */
const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);

/** The first whole zoom at which the polygon's frame is `NAME_ROOM_PX` both wide and high. */
function nameRoomZoom(geometry: MapPolygon['geometry']): number {
  const [west, south, east, north] = boundsOf({
    type: 'FeatureCollection',
    features: [{ type: 'Feature', geometry, properties: {} }],
  });
  const side = Math.min((east - west) / 360, mercatorY(north) - mercatorY(south));
  return Math.ceil(Math.log2(NAME_ROOM_PX / (WORLD_PX * side)));
}

/** The name (and "שלי" for the viewer's own), the coverage or the state, and the chance when it is known. */
const labelOf = (p: MapPolygon, name: string) =>
  [
    p.mine ? `${name} · שלי` : name,
    p.status === 'completed' ? 'הושלם' : p.status === 'unassigned' ? 'לא משובץ' : `${Math.round(p.coverage ?? 0)}%`,
    ...(p.chance ? [`סיכוי ${p.chance}`] : []),
    ...(p.lessRelevant ? ['פחות רלוונטי'] : []),
  ].join('\n');

/**
 * The polygons with their area and a label: the name (and "שלי" for the viewer's own), then the coverage or the state
 * under it, then the share of the probability map the polygon holds when it is known.
 */
export function polygonFeatures(polygons: readonly MapPolygon[]): FeatureCollection {
  const anyMine = polygons.some((p) => p.mine);
  return {
    type: 'FeatureCollection',
    features: polygons.map((p) => ({
      type: 'Feature',
      id: p.id,
      geometry: p.geometry,
      properties: {
        id: p.id,
        status: p.status,
        selected: p.selected ?? false,
        labelShift: p.labelShift ?? 'none',
        ...(p.hideCrowdedName ? { nameRoomZoom: nameRoomZoom(p.geometry) } : {}),
        emphasis: p.mine ? 'mine' : anyMine || p.mine === false ? 'other' : 'none',
        area: formatSquareKm(areaSquareMeters(p.geometry)),
        label: labelOf(p, p.name),
        // From farther away an automatic name is its number alone.
        shortLabel: labelOf(p, shortAreaName(p.name)),
      },
    })),
  };
}

/**
 * One point per polygon for its name. A symbol on the polygon itself is placed once in every map tile the polygon
 * crosses, so close up the name shows twice.
 */
export function polygonLabelFeatures(polygons: readonly MapPolygon[]): FeatureCollection {
  const { features } = polygonFeatures(polygons);
  return {
    type: 'FeatureCollection',
    features: polygons.flatMap((p, i) => {
      const feature = features[i];
      return feature ? [{ ...feature, geometry: { type: 'Point', coordinates: labelPoint(p.geometry) } }] : [];
    }),
  };
}
