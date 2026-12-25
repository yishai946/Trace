import { boundsOf, type Bounds } from '@trace/geo';
import { emptyMissionMapData, type MapReport, type MissionMapData } from '@trace/map';
import type { Mission, MissionPolygon } from '@trace/schemas';
import type { Feature, Point } from 'geojson';
import { labelShift } from './labelShift';

export interface MissionArea {
  data: MissionMapData;
  /** Frames every polygon, the LKP, the rally point and the reports; null while the mission shows none of them. */
  bounds: Bounds | null;
  /** Frames the searcher's own polygon only; null without one. */
  ownBounds: Bounds | null;
}

/** The id of the searcher's own polygon on the area, or null: what makes the map frame the area again when it changes. */
export function ownPolygonId(area: MissionArea): string | null {
  return area.data.polygons.find((p) => p.mine)?.id ?? null;
}

/** Degrees kept around a lone point (about 500 m), so the map does not zoom in as far as it can. */
const POINT_MARGIN = 0.005;

function frame(features: Feature[]): Bounds {
  const [west, south, east, north] = boundsOf({ type: 'FeatureCollection', features });
  return west === east && south === north
    ? [west - POINT_MARGIN, south - POINT_MARGIN, east + POINT_MARGIN, north + POINT_MARGIN]
    : [west, south, east, north];
}

/** A moment as the hour on the searcher's phone, e.g. `13:05`. */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
}

/** A moment as its date and hour on the searcher's phone, e.g. `3.10, 11:20`. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
  return `${date}, ${formatTime(iso)}`;
}

/**
 * The mission area on the map, drawn with the shared Trace Console style: its polygons and, once the mission is
 * known, its LKP and rally point, and the reports it is given (UC-F11). Never other searchers' positions (decisions 31,
 * 32).
 */
export function toMissionArea(
  polygons: MissionPolygon[],
  mission?: Pick<Mission, 'lkp' | 'rallyPoint'>,
  /** The searcher's own polygon, drawn selected (UC-F05). */
  assignedPolygonId?: string | null,
  {
    reports = [],
    ownPosition = null,
  }: {
    /** The reports to draw: the ones this searcher may see (decision 80). */
    reports?: MapReport[];
    /** Where the searcher stands, when the phone knows. */
    ownPosition?: number[] | null;
  } = {},
): MissionArea {
  const lkp = mission?.lkp ?? null;
  const features: Feature[] = [
    ...polygons.map((p) => p.geometry),
    ...(lkp ? [lkp.position] : []),
    ...(mission ? [mission.rallyPoint] : []),
    ...reports.map((r): Point => ({ type: 'Point', coordinates: r.position })),
  ].map((geometry) => ({ type: 'Feature', geometry, properties: {} }));

  const own = polygons.find((p) => p.id === assignedPolygonId);
  return {
    data: {
      ...emptyMissionMapData,
      polygons: polygons.map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        coverage: p.coverage,
        geometry: p.geometry,
        selected: p.id === assignedPolygonId,
        mine: p.id === assignedPolygonId,
        hideCrowdedName: true,
        labelShift:
          p.id === assignedPolygonId
            ? labelShift(p.geometry, mission?.rallyPoint.coordinates ?? null, ownPosition)
            : undefined,
      })),
      lkp: lkp ? { id: 'lkp', position: lkp.position.coordinates, time: formatTime(lkp.observedAt) } : null,
      reports,
      rally: mission ? mission.rallyPoint.coordinates : null,
    },
    bounds: features.length ? frame(features) : null,
    ownBounds: own ? frame([{ type: 'Feature', geometry: own.geometry, properties: {} }]) : null,
  };
}
