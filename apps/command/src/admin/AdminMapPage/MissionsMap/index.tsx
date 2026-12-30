import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import { emptyMissionMapData, buildMapStyle, type MapProvider } from '@trace/map';
import type { AdminMissionItem } from '@trace/schemas';
import { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { getWebTerrainSources } from '../../../map/provider';
import { MISSION_STATUS_LABELS } from '../../../mission/missionStatus';
import { nearestMission } from '../nearestMission';
import styles from '../AdminMapPage.module.css';

/** Israel, until the dots decide the view. */
const START_CENTER: LngLat = [35.0, 31.5];
const START_ZOOM = 7;

interface MissionsMapProps {
  provider: MapProvider;
  themeId: ThemeId;
  /** Missions that have a last known point. */
  missions: AdminMissionItem[];
  onSelect: (mission: AdminMissionItem) => void;
}

/** A plain map with one dot per mission; nothing is drawn on it but those dots. */
export function MissionsMap({ provider, themeId, missions, onSelect }: MissionsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildMapStyle({
        themeId,
        provider,
        terrain: { hillshade: true, contours: false, terrain3d: false },
        lkpLabel: false,
        data: emptyMissionMapData,
        ...getWebTerrainSources(provider),
      }),
      center: START_CENTER,
      zoom: START_ZOOM,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [provider, themeId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = missions.flatMap((mission) => {
      const point = mission.lastKnownPoint?.position.coordinates;
      if (!point) return [];
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = styles.mapDot ?? '';
      dot.dataset['tone'] = MISSION_STATUS_LABELS[mission.status].tone;
      dot.setAttribute('aria-label', mission.name);
      // Keyboard only (no click count): a pointer's click reaches the map, which picks the closest dot.
      dot.addEventListener('click', (event) => {
        if (event.detail !== 0) return;
        event.stopPropagation();
        onSelect(mission);
      });
      return [new Marker({ element: dot }).setLngLat([point[0], point[1]]).addTo(map)];
    });
  }, [missions, onSelect]);

  // The map is named in the deps by what rebuilds it, so a new one is listened to as well.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const openNearest = (event: { point: { x: number; y: number } }) => {
      const dots = missions.flatMap((mission) => {
        const point = mission.lastKnownPoint?.position.coordinates;
        return point ? [{ ...map.project([point[0], point[1]]), mission }] : [];
      });
      const found = nearestMission(event.point, dots);
      if (found) onSelect(found);
    };
    map.on('click', openNearest);
    return () => void map.off('click', openNearest);
  }, [missions, onSelect, provider, themeId]);

  return <div ref={containerRef} className={styles.map} role="region" aria-label="מפה" />;
}
