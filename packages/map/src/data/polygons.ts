import { areaSquareMeters } from '@trace/geo';
import type { FeatureCollection } from 'geojson';
import { formatSquareKm } from '../squareKm';
import type { MapPolygon } from '.';

/** The polygons with their area and a two-line label: the name, then the coverage or the state under it. */
export function polygonFeatures(polygons: readonly MapPolygon[]): FeatureCollection {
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
        area: formatSquareKm(areaSquareMeters(p.geometry)),
        label: [
          p.name,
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
