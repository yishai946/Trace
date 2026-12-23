import { areaSquareMeters } from '@trace/geo';
import type { FeatureCollection } from 'geojson';
import { formatSquareKm } from '../squareKm';
import type { MapPolygon } from '.';

/** The polygons, each labelled with its name (and "שלי" for the viewer's own) over its coverage or state. */
export function polygonFeatures(polygons: MapPolygon[]): FeatureCollection {
  const anyMine = polygons.some((p) => p.mine);
  return {
    type: 'FeatureCollection',
    features: polygons.map((p) => {
      const state =
        p.status === 'completed' ? 'הושלם' : p.status === 'unassigned' ? 'לא משובץ' : `${Math.round(p.coverage ?? 0)}%`;
      return {
        type: 'Feature',
        id: p.id,
        geometry: p.geometry,
        properties: {
          id: p.id,
          status: p.status,
          selected: p.selected ?? false,
          emphasis: p.mine ? 'mine' : anyMine || p.mine === false ? 'other' : 'none',
          area: formatSquareKm(areaSquareMeters(p.geometry)),
          // Two lines: the name, then the coverage or the state under it.
          label: [p.mine ? `${p.name} · שלי` : p.name, state].join('\n'),
        },
      };
    }),
  };
}
