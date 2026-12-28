import type { ThemeId } from '@trace/design';
import type { Bounds, LngLat } from '@trace/geo';
import { emptyMissionMapData, type MapProvider } from '@trace/map';
import { useMemo } from 'react';
import { MissionMap } from '../../map/MissionMap';
import styles from './MissionDetailsPage.module.css';

interface LocationsMapProps {
  provider: MapProvider;
  themeId: ThemeId;
  rally: LngLat;
  destination: LngLat | null;
}

/** A little before and after the points, so their markers are not on the map's edge. */
const MARGIN = 0.002;

const boundsOf = (a: LngLat, b: LngLat): Bounds => [
  Math.min(a[0], b[0]) - MARGIN,
  Math.min(a[1], b[1]) - MARGIN,
  Math.max(a[0], b[0]) + MARGIN,
  Math.max(a[1], b[1]) + MARGIN,
];

/** A small map of the rally point (its flag) and the destination (a plain marker), only to look at: the points are edited below it. */
export function LocationsMap({ provider, themeId, rally, destination }: LocationsMapProps) {
  const data = useMemo(
    () => ({
      ...emptyMissionMapData,
      rally,
      sightings: destination ? [{ id: 'destination', position: destination, label: '' }] : [],
    }),
    [rally, destination],
  );
  const bounds = destination ? boundsOf(rally, destination) : undefined;
  const focus = useMemo(() => ({ center: rally, bounds }), [rally, bounds]);
  return (
    <div className={styles.locationsMap} aria-hidden="true" inert>
      <MissionMap
        provider={provider}
        themeId={themeId}
        data={data}
        initialView={{ center: rally, zoom: 14, bounds }}
        focus={focus}
        controls={false}
      />
    </div>
  );
}
