import type { Bounds, LngLat, Polygon } from '@trace/geo';
import type { ThemeId } from '@trace/design';
import {
  buildMapStyle,
  SATELLITE_SOURCE,
  type MapProvider,
  type MissionMapData,
  type TerrainOptions,
} from '@trace/map';
import { Map as MapLibreMap } from 'maplibre-gl';
import '../maplibre-worker';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { TerraDraw } from 'terra-draw';
import { preloadMapIcons, registerMapIcons } from '../icons';
import { bindMapEvents } from './mapEvents';
import { MapControls, type AddActions } from './MapControls';
import { MapNotices } from './MapNotices';
import { useLatestRef } from './useLatestRef';
import { useMapSync } from './useMapSync';
import { useVisibleArea, type VisibleArea } from './useVisibleArea';
import { useMeasureLabels } from './useMeasureLabels';
import { useMapTool } from './useMapTool';
import { useMapView } from './useMapView';
import { useNavControls } from './useNavControls';
import { useDrawMode } from './useDrawMode';
import { createDraw } from './createDraw';
import { mapOptions } from './mapOptions';
import styles from './MissionMap.module.css';
import { getWebTerrainSources, satelliteSampleTile } from '../provider';

export type { AddActions };
export type { VisibleArea };

export interface MapFocus {
  center: LngLat;
  bounds?: Bounds;
}

/** What a click on an LKP, sighting, report or searcher symbol hit. The current LKP has the id `lkp`; a searcher's id is the participant's. */
export interface PointTarget {
  kind: 'lkp' | 'sighting' | 'report' | 'searcher';
  id: string;
}

interface MissionMapProps {
  provider: MapProvider;
  themeId: ThemeId;
  data: MissionMapData;
  /** Where the map opens. `bounds`, when given, wins over center and zoom. */
  initialView: { center: LngLat; zoom: number; bounds?: Bounds };
  /** Moves the map, e.g. to a place-search result. A new object triggers a new move. */
  focus?: MapFocus | null;
  /** A polygon finished in drawing mode. */
  onPolygonDrawn?: (polygon: Polygon) => void;
  /** A click on a mission polygon in selection mode, or null for a click on empty map. */
  onPolygonSelect?: (polygonId: string | null) => void;
  /** The polygon whose boundary is being reshaped. Its vertices become draggable until this is null again. */
  editing?: { polygonId: string; geometry: Polygon } | null;
  /** The reshaped boundary after each vertex move. */
  onEditChange?: (geometry: Polygon) => void;
  /** A click on the map while placing a point, such as the LKP or rally point. Turns off polygon selection. */
  onMapClick?: (point: LngLat) => void;
  /** A click on an LKP, sighting, report or searcher symbol in selection mode. */
  onPointSelect?: (target: PointTarget) => void;
  /** What the "+" menu adds: a sighting, a rally point or a last-seen point. An action without a handler is disabled. */
  add?: AddActions;
  /** Tools, zoom buttons and cursor coordinates. Off for the map behind the login and mission list screens. */
  controls?: boolean;
  /** What the map shows, once ready and after each move: the hex grid is drawn only there. */
  onVisibleAreaChange?: (area: VisibleArea) => void;
  /** Set when the covered cells failed to load: the map says so, and the button loads them again. */
  coverageFailed?: { onRetry: () => void } | null;
  /** Names the mission: a finished distance measurement stays on its map when the map is taken off the screen and back. */
  measureKey?: string;
}

/** The mission map: Trace Console base map, mission overlays, terrain layers, polygon drawing and coordinates. */
/** Imagery that cannot load (provider or network) sends the map back to its base map. */
function onImageryError(map: MapLibreMap, fallBack: () => void) {
  map.on('error', (e) => {
    if ('sourceId' in e && e.sourceId === SATELLITE_SOURCE) fallBack();
  });
}

export function MissionMap({
  provider,
  themeId,
  data,
  initialView,
  focus,
  onPolygonDrawn,
  onPolygonSelect,
  editing,
  onEditChange,
  onMapClick,
  onPointSelect,
  add = {},
  controls = true,
  onVisibleAreaChange,
  coverageFailed,
  measureKey,
}: MissionMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  // Latest props for map callbacks that are registered once.
  const dataRef = useLatestRef(data);
  const onSelectRef = useLatestRef(onPolygonSelect);
  const onEditChangeRef = useLatestRef(onEditChange);
  const onMapClickRef = useLatestRef(onMapClick);
  const onPointSelectRef = useLatestRef(onPointSelect);
  const editFeatureRef = useRef<string | null>(null);
  const mapView = useMapView();
  const { view, satelliteFailed } = mapView;
  const onSatelliteErrorRef = useLatestRef(mapView.onSatelliteError);

  const [ready, setReady] = useState(false);
  const { tool, toolRef, changeTool, measurePoints, measureKept, measureRun, clearMeasure, crossing, drawCallbacks } =
    useMapTool(onPolygonDrawn, measureKey);
  const [terrain, setTerrain] = useState<TerrainOptions>({ hillshade: true, contours: true, terrain3d: false });
  const [cursor, setCursor] = useState<LngLat | null>(null);

  useVisibleArea(mapRef, ready, onVisibleAreaChange);
  const style = () =>
    buildMapStyle({ themeId, provider, terrain, view, data: dataRef.current, ...getWebTerrainSources(provider) });

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;

    void preloadMapIcons().then(() => {
      if (cancelled || !containerRef.current) return;
      const created = new MapLibreMap(mapOptions(containerRef.current, style(), initialView));
      map = created;
      mapRef.current = created;
      registerMapIcons(created);

      bindMapEvents(
        created,
        { dataRef, toolRef, editFeatureRef, onMapClickRef, onPointSelectRef, onSelectRef },
        setCursor,
      );

      onImageryError(created, () => onSatelliteErrorRef.current());

      created.once('load', () => {
        const draw = createDraw(created, themeId, { editFeatureRef, onEditChangeRef, ...drawCallbacks });
        drawRef.current = draw;
        setReady(true);
      });
    });

    return () => {
      cancelled = true;
      drawRef.current?.stop();
      drawRef.current = null;
      map?.remove();
      mapRef.current = null;
    };
    // The map is created once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- creating the map again on a prop change would reset it
  }, []);

  useMapSync({ mapRef, drawRef, ready, themeId, terrain, view, data, focus, style });
  const { nav, locationFailed } = useNavControls(mapRef, data, ready);

  const placing = !!onMapClick;
  useDrawMode({
    drawRef,
    mapRef,
    editFeatureRef,
    ready,
    editing,
    tool,
    measure: {
      kept: measureKept,
      run: measureRun,
      points: measurePoints,
      onRestored: (points) => drawCallbacks.onMeasureRef.current?.(points),
    },
    placing,
    onExitDrawing: () => changeTool('select'),
  });

  useMeasureLabels({ mapRef, ready, points: measurePoints, kept: measureKept, onDelete: clearMeasure });

  return (
    <div className={styles.root}>
      <div ref={containerRef} className={styles.map} data-tool={tool} aria-label="מפת המסע" role="region" />

      {controls && (
        <MapControls
          tool={tool}
          onToolChange={changeTool}
          drawingDisabled={!!editing || !onPolygonDrawn || placing}
          measureDisabled={!!editing || placing}
          add={add}
          terrain={terrain}
          onTerrainChange={setTerrain}
          view={mapView.view}
          onViewChange={mapView.change}
          themeId={themeId}
          satelliteTile={satelliteSampleTile(provider)}
          nav={nav}
          cursor={cursor}
        />
      )}

      <MapNotices
        tool={tool}
        measurePoints={measurePoints}
        onCancelMeasure={() => changeTool('select')}
        editing={!!editing}
        crossing={crossing}
        satelliteFailed={satelliteFailed}
        locationFailed={locationFailed}
        coverageFailed={coverageFailed}
      />
    </div>
  );
}
