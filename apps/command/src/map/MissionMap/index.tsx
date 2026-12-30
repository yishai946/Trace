import type { Bounds, LngLat, Polygon } from '@trace/geo';
import type { ThemeId } from '@trace/design';
import { type MapProvider, type MissionMapData, type TerrainOptions } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import '../maplibre-worker';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useRef, useState } from 'react';
import type { TerraDraw } from 'terra-draw';
import { MapControls, type AddActions } from './MapControls';
import { MapNotices } from './MapNotices';
import {
  ProbabilityOverlay,
  ProbabilityTools,
  useProbabilityTools,
  useProbabilityView,
  type ProbabilityInfo,
} from '../probability';
import { useLatestRef } from './useLatestRef';
import { useMapCallbackRefs } from './useMapCallbackRefs';
import { useCreateMap } from './useCreateMap';
import { useLkpPick } from './useLkpPick';
import { useMapSync } from './useMapSync';
import { useVisibleArea, type VisibleArea } from './useVisibleArea';
import { useMeasureLabels } from './useMeasureLabels';
import { useMapTool } from './useMapTool';
import { useMapView } from './useMapView';
import { useNavControls } from './useNavControls';
import { useDrawMode } from './useDrawMode';
import styles from './MissionMap.module.css';
import { satelliteSampleTile } from '../provider';
import { missionStyle } from './missionStyle';

export type { AddActions };
export type { VisibleArea };

export interface MapFocus {
  center: LngLat;
  bounds?: Bounds;
  /** Screen pixels from the map's centre to show the place at, when a panel covers part of the map. */
  offset?: [number, number];
}

/** What a click on an LKP, sighting, report or searcher symbol hit. The current LKP has the id `lkp`; a searcher's id is the participant's. */
export interface PointTarget {
  kind: 'lkp' | 'sighting' | 'report' | 'searcher';
  id: string;
}

export interface MissionMapProps {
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
  /** A click on an area of a proposed split, by its priority. */
  onDraftSelect?: (priority: number) => void;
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
  /** The probability map's key and notices; without it the map has none (UC-C23). */
  probability?: ProbabilityInfo;
  /** Asks for the details of the probability map's calculation (UC-C24). */
  onShowBasis?: () => void;
}

/** The probability map's part of the layers panel; the details of the calculation need a map to explain. */
const probabilityControlOf = (
  info: ProbabilityInfo | undefined,
  { view, change }: ReturnType<typeof useProbabilityView>,
  onShowBasis: (() => void) | undefined,
) =>
  info && {
    view,
    onChange: change,
    onDetails: info.hasMap ? onShowBasis : undefined,
    onRecalculate: info.onRecalculate,
    recalculating: info.recalculating,
  };

/** The mission map: Trace Console base map, mission overlays, terrain layers, polygon drawing and coordinates. */
export function MissionMap({
  provider,
  themeId,
  data,
  initialView,
  focus,
  onPolygonDrawn,
  onPolygonSelect,
  onDraftSelect,
  editing,
  onEditChange,
  onMapClick,
  onPointSelect,
  add = {},
  controls = true,
  onVisibleAreaChange,
  coverageFailed,
  measureKey,
  probability,
  onShowBasis,
}: MissionMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  const editFeatureRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const onLkpPick = useLkpPick(mapRef, ready, data);
  const refs = useMapCallbackRefs({
    data,
    onLkpPick,
    onPolygonSelect,
    onDraftSelect,
    onEditChange,
    onMapClick,
    onPointSelect,
  });
  const mapView = useMapView();
  const { view, satelliteFailed } = mapView;
  const onSatelliteErrorRef = useLatestRef(mapView.onSatelliteError);

  const { tool, toolRef, changeTool, measurePoints, measureKept, measureRun, clearMeasure, crossing, drawCallbacks } =
    useMapTool(onPolygonDrawn, measureKey);
  const [terrain, setTerrain] = useState<TerrainOptions>({ hillshade: true, contours: true, terrain3d: false });
  const [cursor, setCursor] = useState<LngLat | null>(null);
  const probabilityView = useProbabilityView(mapRef, ready, { themeId, data, info: probability });
  const probabilityTools = useProbabilityTools(mapRef, ready, probability, probabilityView.view);
  useVisibleArea(mapRef, ready, onVisibleAreaChange);
  const style = () =>
    missionStyle({ themeId, provider, terrain, view, probability: probabilityView.view, data: dataRef.current });

  useCreateMap({
    containerRef,
    mapRef,
    drawRef,
    setReady,
    setCursor,
    themeId,
    initialView,
    style,
    refs: { ...refs, toolRef, editFeatureRef },
    onSatelliteErrorRef,
    drawCallbacks,
  });

  useMapSync({ mapRef, drawRef, ready, themeId, terrain, view, data, focus, style });
  const { nav, locationFailed } = useNavControls(mapRef, data, ready);

  const placing = !!onMapClick;
  const dataRef = refs.dataRef;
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
          probability={probabilityControlOf(probability, probabilityView, onShowBasis)}
          view={mapView.view}
          onViewChange={mapView.change}
          themeId={themeId}
          satelliteTile={satelliteSampleTile(provider)}
          nav={nav}
          navTools={probability?.hasMap && <ProbabilityTools {...probabilityTools} />}
          navToolsActive={probabilityTools.inspecting}
          cursor={cursor}
        />
      )}

      {probability && <ProbabilityOverlay info={probability} tools={probabilityTools} />}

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
