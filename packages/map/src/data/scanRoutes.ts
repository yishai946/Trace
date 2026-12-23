import { formatCallsign } from '@trace/domain';
import type { LngLat } from '@trace/geo';
import type { Feature, FeatureCollection } from 'geojson';

/** One searcher's scan route in a polygon (UC-C27): a proposal being reviewed, or the approved route. */
export interface MapScanRoute {
  participantId: string;
  callsign: number;
  /** The route in runs: it breaks where it jumps, such as over a bay of the polygon. */
  lines: LngLat[][];
  /** A proposal not approved yet: drawn dashed. */
  draft?: boolean;
}

/** The routes as lines, each labeled with its searcher's callsign along the line. */
export function scanRouteFeatures(routes: readonly MapScanRoute[] = []): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes.map((route): Feature => ({
      type: 'Feature',
      geometry: { type: 'MultiLineString', coordinates: route.lines },
      properties: {
        participantId: route.participantId,
        label: formatCallsign(route.callsign),
        draft: route.draft ?? false,
      },
    })),
  };
}
