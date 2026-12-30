import type { LngLat } from '@trace/geo';
import type { MissionMapData } from '@trace/map';
import type { Map as MapLibreMap, PointLike } from 'maplibre-gl';
import type { RefObject } from 'react';
import { pointFocus, polygonFocus } from '../../focusTargets';
import type { MapTool } from '../../MapToolbar';
import type { PointTarget } from '..';
import { moveMapTo } from '../useMapSync';

const POLYGON_FILL_LAYER = 'mission-polygon-fill';
const DRAFT_FILL_LAYER = 'mission-draft-area-fill';
const SIGHTING_LAYER = 'mission-sightings';
const REPORT_LAYER = 'mission-reports';
const LKP_LAYER = 'mission-lkp';
const LKP_HISTORY_LAYER = 'mission-lkp-history';
const UNIT_LAYER = 'mission-units';
const POINT_LAYERS = [SIGHTING_LAYER, REPORT_LAYER, LKP_LAYER, LKP_HISTORY_LAYER, UNIT_LAYER];

interface MapEventRefs {
  dataRef: RefObject<MissionMapData>;
  toolRef: RefObject<MapTool>;
  /** The polygon being reshaped, if any. */
  editFeatureRef: RefObject<string | null>;
  onMapClickRef: RefObject<((point: LngLat) => void) | undefined>;
  onPointSelectRef: RefObject<((target: PointTarget) => void) | undefined>;
  onSelectRef: RefObject<((polygonId: string | null) => void) | undefined>;
  /** The last-seen point a click picked, or null for a click on anything else. */
  onLkpPickRef?: RefObject<((id: string | null) => void) | undefined>;
  /** A click on an area of a proposed split, by its priority. */
  onDraftSelectRef?: RefObject<((priority: number) => void) | undefined>;
}

/** What a click on a point symbol selected, from the layer it hit and the id in its properties. */
function pointTarget(layerId: string, id: unknown): PointTarget {
  if (layerId === SIGHTING_LAYER && typeof id === 'string') return { kind: 'sighting', id };
  if (layerId === REPORT_LAYER && typeof id === 'string') return { kind: 'report', id };
  if (layerId === UNIT_LAYER && typeof id === 'string') return { kind: 'searcher', id };
  return { kind: 'lkp', id: typeof id === 'string' ? id : 'lkp' };
}

/** A click on a point symbol selects it and flies the map to it; false when there is none under the click. */
function selectPoint(map: MapLibreMap, refs: MapEventRefs, at: PointLike): boolean {
  const [point] = map.queryRenderedFeatures(at, { layers: POINT_LAYERS });
  if (!point) return false;
  const target = pointTarget(point.layer.id, point.properties?.id);
  refs.onPointSelectRef.current?.(target);
  if (target.kind === 'lkp') refs.onLkpPickRef?.current?.(target.id);
  const focus = pointFocus(refs.dataRef.current, target);
  if (focus) moveMapTo(map, focus);
  return true;
}

/** A click on an area of a proposed split marks it; false when it is not on one, or no split is open. */
function selectDraft(map: MapLibreMap, refs: MapEventRefs, at: PointLike): boolean {
  const onDraft = refs.onDraftSelectRef?.current;
  if (!onDraft) return false;
  const [draft] = map.queryRenderedFeatures(at, { layers: [DRAFT_FILL_LAYER] });
  const priority = draft?.properties?.priority;
  if (typeof priority !== 'number') return false;
  onDraft(priority);
  return true;
}

/** What a click in selection mode picked: a symbol, an area of a proposed split, or a polygon, which the map flies to. */
function selectAt(map: MapLibreMap, refs: MapEventRefs, at: PointLike) {
  if (selectPoint(map, refs, at) || selectDraft(map, refs, at)) return;
  const [hit] = map.queryRenderedFeatures(at, { layers: [POLYGON_FILL_LAYER] });
  const id = hit?.properties?.id;
  refs.onSelectRef.current?.(typeof id === 'string' ? id : null);
  const focus = typeof id === 'string' ? polygonFocus(refs.dataRef.current, id) : null;
  if (focus) moveMapTo(map, focus);
}

/**
 * The cursor coordinates, clicks (placing a point, selecting a symbol or a polygon, which also flies the map to it)
 * and the pointer cursor.
 */
export function bindMapEvents(map: MapLibreMap, refs: MapEventRefs, onCursor: (cursor: LngLat | null) => void) {
  const { toolRef, editFeatureRef, onMapClickRef } = refs;
  let frame = 0;
  map.on('mousemove', (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => onCursor([e.lngLat.lng, e.lngLat.lat]));
  });
  map.on('mouseout', () => onCursor(null));

  // Selecting polygons: only with the selection tool, and not while a boundary is being reshaped.
  const selecting = () => toolRef.current === 'select' && !editFeatureRef.current && !onMapClickRef.current;
  // The tool when the click was pressed. Terra Draw finishes a shape or a measuring line on the release, which ends the
  // tool before the map reports the click; that click still belongs to the tool and must not select what lies under it.
  const pressed: { tool: MapTool | null } = { tool: null };
  map.getCanvas().addEventListener('pointerdown', () => (pressed.tool = toolRef.current), true);
  map.on('click', (e) => {
    const toolOfClick = pressed.tool ?? toolRef.current;
    pressed.tool = null;
    if (toolOfClick !== 'select') return;
    // Any click puts the last-seen label away; one on a last-seen point writes it again.
    refs.onLkpPickRef?.current?.(null);
    if (onMapClickRef.current) {
      onMapClickRef.current([e.lngLat.lng, e.lngLat.lat]);
      return;
    }
    if (!selecting()) return;
    selectAt(map, refs, e.point);
  });
  for (const layer of [POLYGON_FILL_LAYER, DRAFT_FILL_LAYER, ...POINT_LAYERS]) {
    map.on('mousemove', layer, () => {
      if (selecting()) map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', layer, () => {
      if (selecting()) map.getCanvas().style.cursor = '';
    });
  }
}
