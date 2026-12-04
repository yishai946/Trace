import { formatCallsign } from '@trace/domain';
import type { LngLat, Polygon } from '@trace/geo';
import type { Feature, FeatureCollection, Geometry, MultiPolygon } from 'geojson';

export type PolygonStatus = 'unassigned' | 'active' | 'completed';
export type UnitState = 'normal' | 'warning' | 'offline' | 'sos';

export interface MapPolygon {
  id: string;
  /** The polygon's name, e.g. `ואדי צפוני`. */
  name: string;
  status: PolygonStatus;
  /** Coverage estimate in percent, or null before any searching. */
  coverage: number | null;
  geometry: Polygon;
  /** The polygon open in the Inspector. */
  selected?: boolean;
}

export interface MapUnit {
  id: string;
  callsign: number;
  /** `warning` covers out of bounds, low battery and weak GPS; `offline` is lost connection. */
  state: UnitState;
  position: LngLat;
}

export interface MapTrack {
  unitId: string;
  /** The status of the searcher's polygon: the route is drawn in that polygon's color. */
  status: PolygonStatus;
  positions: LngLat[];
}

/** The ground searched so far in one polygon (UC-S02), drawn under the polygon's outline. */
export interface MapCoverage {
  polygonId: string;
  status: PolygonStatus;
  geometry: Polygon | MultiPolygon;
}

export interface MapPoint {
  id: string;
  position: LngLat;
  /** Local time label, e.g. `13:05`. */
  time?: string;
}

export interface MapSighting extends MapPoint {
  /** Number and time, e.g. `1 14:22`. */
  label: string;
  /** TRACE suggests making it the new LKP (UC-C04). */
  suggested?: boolean;
}

export interface MapReport extends MapPoint {
  hazard: boolean;
  /** A "located" report (decision 18): an accent ring and a flag with its time. */
  located?: boolean;
}

/** An active SOS (UC-C14): where the searcher sent it from. */
export interface MapSos {
  id: string;
  position: LngLat;
  callsign: number;
}

/** Everything a mission shows on the map. */
export interface MissionMapData {
  polygons: MapPolygon[];
  units: MapUnit[];
  tracks: MapTrack[];
  coverage: MapCoverage[];
  lkp: MapPoint | null;
  lkpHistory: MapPoint[];
  sightings: MapSighting[];
  rally: LngLat | null;
  reports: MapReport[];
  sos: MapSos[];
}

export const emptyMissionMapData: MissionMapData = {
  polygons: [],
  units: [],
  tracks: [],
  coverage: [],
  lkp: null,
  lkpHistory: [],
  sightings: [],
  rally: null,
  reports: [],
  sos: [],
};

export const SOURCE = {
  polygons: 'trace-polygons',
  tracks: 'trace-tracks',
  coverage: 'trace-coverage',
  units: 'trace-units',
  lkp: 'trace-lkp',
  lkpHistory: 'trace-lkp-history',
  sightings: 'trace-sightings',
  rally: 'trace-rally',
  reports: 'trace-reports',
  sos: 'trace-sos',
} as const;

type SourceId = (typeof SOURCE)[keyof typeof SOURCE];

const collection = <G extends Geometry>(features: Feature<G>[]): FeatureCollection<G> => ({
  type: 'FeatureCollection',
  features,
});

const point = (position: LngLat, properties: Record<string, unknown>): Feature => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: position },
  properties,
});

/** Converts mission data to the GeoJSON each overlay source expects. */
export function toMissionSources(data: MissionMapData): Record<SourceId, FeatureCollection> {
  return {
    [SOURCE.polygons]: collection(
      data.polygons.map((p) => ({
        type: 'Feature',
        id: p.id,
        geometry: p.geometry,
        properties: {
          id: p.id,
          status: p.status,
          selected: p.selected ?? false,
          // Two lines: the name, then the coverage or the state under it.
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
    ),
    [SOURCE.coverage]: collection(
      data.coverage.map((c) => ({
        type: 'Feature',
        geometry: c.geometry,
        properties: { polygonId: c.polygonId, status: c.status },
      })),
    ),
    [SOURCE.tracks]: collection(
      data.tracks
        .filter((t) => t.positions.length > 1)
        .map((t) => ({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: t.positions },
          properties: { unitId: t.unitId, status: t.status },
        })),
    ),
    [SOURCE.units]: collection(
      data.units.map((u) => point(u.position, { id: u.id, state: u.state, callsign: formatCallsign(u.callsign) })),
    ),
    [SOURCE.lkp]: collection(
      data.lkp ? [point(data.lkp.position, { label: `נראה לאחרונה ${data.lkp.time ?? ''}`.trim() })] : [],
    ),
    [SOURCE.lkpHistory]: collection(
      data.lkpHistory.map((p) => point(p.position, { id: p.id, label: `נראה לאחרונה ${p.time ?? ''}`.trim() })),
    ),
    [SOURCE.sightings]: collection(
      data.sightings.map((p) => point(p.position, { id: p.id, label: p.label, suggested: p.suggested ?? false })),
    ),
    [SOURCE.rally]: collection(data.rally ? [point(data.rally, {})] : []),
    [SOURCE.reports]: collection(
      data.reports.map((r) =>
        point(r.position, {
          id: r.id,
          hazard: r.hazard,
          located: r.located ?? false,
          label: r.located ? `אותר ${r.time ?? ''}`.trim() : '',
        }),
      ),
    ),
    [SOURCE.sos]: collection(
      data.sos.map((s) => point(s.position, { id: s.id, label: `SOS ${formatCallsign(s.callsign)}` })),
    ),
  };
}
