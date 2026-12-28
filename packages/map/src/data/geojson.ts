import type { LngLat } from '@trace/geo';
import type { Feature, FeatureCollection, Geometry, Point } from 'geojson';

export const collection = <G extends Geometry>(features: Feature<G>[]): FeatureCollection<G> => ({
  type: 'FeatureCollection',
  features,
});

export const point = (position: LngLat, properties: Record<string, unknown>): Feature<Point> => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: position },
  properties,
});
