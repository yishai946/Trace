import { formatCallsign } from '@trace/domain';
import type { LngLat, Polygon } from '@trace/geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { polygonFeatures, polygonLabelFeatures } from './polygons';
import { coarseCoverageFeatures, coverageFeatures, focusFeatures, gridFeatures } from './coverage';
import {
  containmentFeatures,
  draftAreaFeatures,
  type MapDraftArea,
  patchFeatures,
  probabilityCellFeatures,
  type MapProbability,
} from './probability';

export type { MapContainment, MapDraftArea, MapPatch, MapProbability, MapProbabilityCell } from './probability';
import { scanRouteFeatures, type MapScanRoute } from './scanRoutes';

export type { MapScanRoute } from './scanRoutes';
import { SOURCE } from './sources';
import { containmentLabelFeatures, draftAreaLabelFeatures, scanRouteLabelFeatures } from './shapeLabels';

export type PolygonStatus = 'unassigned' | 'active' | 'completed';
export type UnitState = 'normal' | 'warning' | 'offline' | 'sos';

export interface MapPolygon {
  id: string;
  /** The polygon's name, e.g. `ואדי צפוני`. */
  name: string;
  status: PolygonStatus;
  /** Coverage estimate in percent, or null before any searching. */
  coverage: number | null;
  /** The part of the probability map the polygon holds, as text for its label (Command); absent without a map. */
  chance?: string;
  geometry: Polygon;
  /** The polygon open in the Inspector. */
  selected?: boolean;
  /** The viewing searcher's own polygon (Field): named "שלי". `false`, or another polygon being theirs, marks it as not assigned to them. */
  mine?: boolean;
  /** Moves its label off a point drawn over the middle of the polygon. */
  labelShift?: 'up' | 'down';
  /**
   * Hides a name whose middle is taken while the polygon is too small on screen to hold it moved aside, until zoomed in
   * (Field). Without it the name moves to a free side at every zoom.
   */
  hideCrowdedName?: boolean;
}

export interface MapUnit {
  id: string;
  callsign: number;
  /** `warning` covers out of bounds, low battery and weak GPS; `offline` is lost connection. */
  state: UnitState;
  position: LngLat;
}

/** One covered hex cell: its closed ring, and how many different searchers covered it (the heat). */
export interface MapCoverageCell {
  ring: LngLat[];
  visitors: number;
  /** For a coarse cell, the share (0 to 1) of its fine cells that are covered; a fine cell is whole. */
  share?: number;
}

/** The cells covered so far in one polygon (UC-S02), drawn under the polygon's outline, redder the more searchers. */
export interface MapCoverage {
  polygonId: string;
  status: PolygonStatus;
  cells: MapCoverageCell[];
  /** The same cells merged into larger ones, for the map zoomed out: tens of times fewer features to draw. */
  coarse?: MapCoverageCell[];
}

/** The hex grid of one polygon: the closed ring of every cell, drawn faintly when zoomed in. */
export interface MapGrid {
  polygonId: string;
  rings: LngLat[][];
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
  /** The route the phone sent with the call (decision 103), in walked pieces: the line breaks across a long gap. */
  track?: LngLat[][];
}

/** Everything a mission shows on the map. */
export interface MissionMapData {
  polygons: MapPolygon[];
  units: MapUnit[];
  coverage: MapCoverage[];
  grid: MapGrid[];
  lkp: MapPoint | null;
  lkpHistory: MapPoint[];
  sightings: MapSighting[];
  rally: LngLat | null;
  reports: MapReport[];
  sos: MapSos[];
  /** The cells one searcher covered, outlined over the rest: their searched ground, in place of a route. */
  focus?: LngLat[][];
  /** The scan routes of the open polygon (#605). */
  scanRoutes?: MapScanRoute[];
  /** A point chosen in a list, ringed so it stands out among the symbols. */
  highlight?: LngLat | null;
  /** The probability map and its Containment lines (UC-C23). */
  probability?: MapProbability | null;
  /** The outline of a search area TRACE recommends, not saved yet (UC-C25). */
  draftArea?: LngLat[][] | null;
  /** The areas of a proposed split, not saved yet, numbered by priority. */
  draftAreas?: MapDraftArea[];
}

export const emptyMissionMapData: MissionMapData = {
  polygons: [],
  units: [],
  coverage: [],
  grid: [],
  lkp: null,
  lkpHistory: [],
  sightings: [],
  rally: null,
  reports: [],
  sos: [],
};

export { SOURCE } from './sources';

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

/** How each overlay source is built from the mission data. */
const BUILDERS: Record<SourceId, (data: MissionMapData) => FeatureCollection> = {
  [SOURCE.polygons]: (data) => polygonFeatures(data.polygons),
  [SOURCE.polygonLabels]: (data) => polygonLabelFeatures(data.polygons),
  [SOURCE.coverage]: ({ coverage }) => coverageFeatures(coverage),
  [SOURCE.coverageCoarse]: ({ coverage }) => coarseCoverageFeatures(coverage),
  [SOURCE.coverageFocus]: ({ focus }) => focusFeatures(focus),
  [SOURCE.grid]: ({ grid }) => gridFeatures(grid),
  [SOURCE.units]: (data) =>
    collection(
      data.units.map((u) => point(u.position, { id: u.id, state: u.state, callsign: formatCallsign(u.callsign) })),
    ),
  [SOURCE.lkp]: (data) =>
    collection(data.lkp ? [point(data.lkp.position, { label: `נראה לאחרונה ${data.lkp.time ?? ''}`.trim() })] : []),
  [SOURCE.lkpHistory]: (data) =>
    collection(
      data.lkpHistory.map((p) => point(p.position, { id: p.id, label: `נראה לאחרונה ${p.time ?? ''}`.trim() })),
    ),
  [SOURCE.sightings]: (data) =>
    collection(
      data.sightings.map((p) => point(p.position, { id: p.id, label: p.label, suggested: p.suggested ?? false })),
    ),
  [SOURCE.highlight]: (data) => collection(data.highlight ? [point(data.highlight, {})] : []),
  [SOURCE.rally]: (data) => collection(data.rally ? [point(data.rally, {})] : []),
  [SOURCE.reports]: (data) =>
    collection(
      data.reports.map((r) =>
        point(r.position, {
          id: r.id,
          hazard: r.hazard,
          located: r.located ?? false,
          label: r.located ? `אותר ${r.time ?? ''}`.trim() : '',
        }),
      ),
    ),
  [SOURCE.sosTracks]: (data) =>
    collection(
      data.sos.flatMap((s) => {
        const pieces = (s.track ?? []).filter((piece) => piece.length > 1);
        if (pieces.length === 0) return [];
        return [
          { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: pieces }, properties: { id: s.id } },
        ];
      }),
    ),
  [SOURCE.scanRoutes]: (data) => scanRouteFeatures(data.scanRoutes),
  [SOURCE.probability]: ({ probability }) => probabilityCellFeatures(probability),
  [SOURCE.probabilityContainment]: ({ probability }) => containmentFeatures(probability),
  [SOURCE.probabilityPatches]: ({ probability }) => patchFeatures(probability),
  [SOURCE.draftArea]: ({ draftArea, draftAreas }) => draftAreaFeatures(draftArea, draftAreas),
  [SOURCE.draftAreaLabels]: ({ draftAreas }) => draftAreaLabelFeatures(draftAreas),
  [SOURCE.probabilityLabels]: ({ probability }) => containmentLabelFeatures(probability),
  [SOURCE.scanRouteLabels]: ({ scanRoutes }) => scanRouteLabelFeatures(scanRoutes),
  [SOURCE.sos]: (data) =>
    collection(data.sos.map((s) => point(s.position, { id: s.id, label: `SOS ${formatCallsign(s.callsign)}` }))),
};

/** The field of the mission data each overlay source is built from. */
const INPUT: Record<SourceId, keyof MissionMapData> = {
  [SOURCE.polygons]: 'polygons',
  [SOURCE.polygonLabels]: 'polygons',
  [SOURCE.coverage]: 'coverage',
  [SOURCE.coverageCoarse]: 'coverage',
  [SOURCE.coverageFocus]: 'focus',
  [SOURCE.grid]: 'grid',
  [SOURCE.units]: 'units',
  [SOURCE.lkp]: 'lkp',
  [SOURCE.lkpHistory]: 'lkpHistory',
  [SOURCE.sightings]: 'sightings',
  [SOURCE.rally]: 'rally',
  [SOURCE.reports]: 'reports',
  [SOURCE.sosTracks]: 'sos',
  [SOURCE.sos]: 'sos',
  [SOURCE.scanRoutes]: 'scanRoutes',
  [SOURCE.probability]: 'probability',
  [SOURCE.probabilityContainment]: 'probability',
  [SOURCE.probabilityPatches]: 'probability',
  [SOURCE.draftArea]: 'draftArea',
  [SOURCE.highlight]: 'highlight',
  [SOURCE.draftAreaLabels]: 'draftAreas',
  [SOURCE.probabilityLabels]: 'probability',
  [SOURCE.scanRouteLabels]: 'scanRoutes',
};

const SOURCE_IDS = Object.values(SOURCE);

/** Converts mission data to the GeoJSON each overlay source expects. */
export function toMissionSources(data: MissionMapData): Record<SourceId, FeatureCollection> {
  return {
    [SOURCE.polygons]: BUILDERS[SOURCE.polygons](data),
    [SOURCE.polygonLabels]: BUILDERS[SOURCE.polygonLabels](data),
    [SOURCE.coverage]: BUILDERS[SOURCE.coverage](data),
    [SOURCE.coverageCoarse]: BUILDERS[SOURCE.coverageCoarse](data),
    [SOURCE.coverageFocus]: BUILDERS[SOURCE.coverageFocus](data),
    [SOURCE.grid]: BUILDERS[SOURCE.grid](data),
    [SOURCE.units]: BUILDERS[SOURCE.units](data),
    [SOURCE.lkp]: BUILDERS[SOURCE.lkp](data),
    [SOURCE.lkpHistory]: BUILDERS[SOURCE.lkpHistory](data),
    [SOURCE.sightings]: BUILDERS[SOURCE.sightings](data),
    [SOURCE.rally]: BUILDERS[SOURCE.rally](data),
    [SOURCE.reports]: BUILDERS[SOURCE.reports](data),
    [SOURCE.sosTracks]: BUILDERS[SOURCE.sosTracks](data),
    [SOURCE.sos]: BUILDERS[SOURCE.sos](data),
    [SOURCE.scanRoutes]: BUILDERS[SOURCE.scanRoutes](data),
    [SOURCE.probability]: BUILDERS[SOURCE.probability](data),
    [SOURCE.probabilityContainment]: BUILDERS[SOURCE.probabilityContainment](data),
    [SOURCE.probabilityPatches]: BUILDERS[SOURCE.probabilityPatches](data),
    [SOURCE.draftArea]: BUILDERS[SOURCE.draftArea](data),
    [SOURCE.highlight]: BUILDERS[SOURCE.highlight](data),
    [SOURCE.draftAreaLabels]: BUILDERS[SOURCE.draftAreaLabels](data),
    [SOURCE.probabilityLabels]: BUILDERS[SOURCE.probabilityLabels](data),
    [SOURCE.scanRouteLabels]: BUILDERS[SOURCE.scanRouteLabels](data),
  };
}

/**
 * Only the sources whose input changed since `previous`, rebuilt. A field the caller keeps by reference (the hex grid,
 * the covered cells) is not rebuilt or sent to the map again on every position update: the grid of a large polygon
 * has tens of thousands of cells, and re-tiling it each time made the map crawl.
 */
export function changedMissionSources(
  previous: MissionMapData | null,
  data: MissionMapData,
): Partial<Record<SourceId, FeatureCollection>> {
  const changed = SOURCE_IDS.filter((id) => !previous || previous[INPUT[id]] !== data[INPUT[id]]);
  return Object.fromEntries(changed.map((id) => [id, BUILDERS[id](data)]));
}
