import { areaSquareMeters, labelPoint } from '@trace/geo';
import type { FeatureCollection } from 'geojson';
import { formatSquareKm } from '../squareKm';
import type { MapPolygon } from '.';

/**
 * The polygons with their area and a two-line label: the name (and "שלי" for the viewer's own), then the coverage or
 * the state under it.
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
        emphasis: p.mine ? 'mine' : anyMine || p.mine === false ? 'other' : 'none',
        area: formatSquareKm(areaSquareMeters(p.geometry)),
        label: [
          p.mine ? `${p.name} · שלי` : p.name,
          p.status === 'completed'
            ? 'הושלם'
            : p.status === 'unassigned'
              ? 'לא משובץ'
              : `${Math.round(p.coverage ?? 0)}%`,
        ].join('\n'),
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
