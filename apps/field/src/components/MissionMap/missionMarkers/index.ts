import type { LngLat } from '@trace/geo';
import type { MapIconName, MapReport, MissionMapData } from '@trace/map';

/** A point Field draws as a symbol marker, with the name shown next to it (empty for none). */
export interface MissionMarker {
  id: string;
  icon: MapIconName;
  position: LngLat;
  text: string;
}

export const reportIcon = (report: Pick<MapReport, 'hazard' | 'located'>): MapIconName =>
  report.located ? 'located' : report.hazard ? 'hazard' : 'report';

/** Every marker on the mission map, in the order their names get room when they cannot all fit where they like. */
export function missionMarkers(
  data: MissionMapData,
  sighting: { position: LngLat; label: string } | null = null,
): MissionMarker[] {
  const { rally, lkp, reports } = data;
  return [
    ...(rally ? [{ id: 'rally', icon: 'rally' as const, position: rally, text: 'כינוס' }] : []),
    ...(lkp
      ? [{ id: 'lkp', icon: 'lkp' as const, position: lkp.position, text: `נראה לאחרונה ${lkp.time ?? ''}`.trim() }]
      : []),
    ...reports.map((report) => ({
      id: `report-${report.id}`,
      icon: reportIcon(report),
      position: report.position,
      text: report.located ? (report.time ?? '') : '',
    })),
    ...(sighting
      ? [{ id: 'sighting', icon: 'sighting' as const, position: sighting.position, text: sighting.label }]
      : []),
  ];
}
