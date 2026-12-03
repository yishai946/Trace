import type { ThemeId } from '@trace/design';
import type { Polygon } from '@trace/geo';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'react';
import {
  TerraDraw,
  TerraDrawCircleMode,
  TerraDrawLineStringMode,
  TerraDrawModeUndoRedo,
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { LngLat } from '@trace/geo';
import { drawStyles, measureStyles, selectStyles } from './drawStyles';

export const DRAW_PREFIX = 'td';

interface DrawRefs {
  /** The polygon being reshaped, if any. */
  editFeatureRef: RefObject<string | null>;
  onEditChangeRef: RefObject<((geometry: Polygon) => void) | undefined>;
  onDrawnRef: RefObject<((polygon: Polygon) => void) | undefined>;
  /** The points of the measuring line after each change; empty when it is removed. */
  onMeasureRef: RefObject<((points: LngLat[]) => void) | undefined>;
}

/** Modes that make a mission polygon. */
const POLYGON_MODES = ['polygon', 'rectangle', 'circle'];

/** Terra Draw on the map: a polygon drawing mode and a selection mode with draggable vertices. */
export function createDraw(map: MapLibreMap, themeId: ThemeId, refs: DrawRefs): TerraDraw {
  const { editFeatureRef, onEditChangeRef, onDrawnRef, onMeasureRef } = refs;
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map: map, prefixId: DRAW_PREFIX }),
    // Escape removes the last point (see escapeDrawing); Terra Draw's own Escape would drop the whole drawing.
    undoRedo: { modeLevel: new TerraDrawModeUndoRedo() },
    modes: [
      new TerraDrawPolygonMode({
        styles: drawStyles(themeId),
        keyEvents: { cancel: null, finish: 'Enter' },
        validation: (feature, { updateType }) =>
          updateType === 'finish' || updateType === 'commit' ? ValidateNotSelfIntersecting(feature) : { valid: true },
      }),
      new TerraDrawRectangleMode({ styles: drawStyles(themeId) }),
      new TerraDrawCircleMode({ styles: drawStyles(themeId), projection: 'globe' }),
      new TerraDrawLineStringMode({ styles: measureStyles(themeId), keyEvents: { cancel: null, finish: 'Enter' } }),
      new TerraDrawSelectMode({
        styles: selectStyles(themeId),
        allowManualSelection: false,
        allowManualDeselection: false,
        keyEvents: null,
        flags: {
          polygon: {
            feature: {
              draggable: false,
              selfIntersectable: false,
              coordinates: { draggable: true, midpoints: true, deletable: true },
            },
          },
        },
      }),
    ],
  });
  draw.start();
  draw.on('change', (ids, type) => {
    const editId = editFeatureRef.current;
    reportMeasure(draw, ids, type, onMeasureRef.current);
    if (type !== 'update' || !editId || !ids.includes(editId)) return;
    const feature = draw.getSnapshotFeature(editId);
    if (feature?.geometry.type === 'Polygon') onEditChangeRef.current?.(feature.geometry);
  });
  // Terra Draw also reports "finish" when a vertex drag ends in select mode; only drawing creates polygons.
  draw.on('finish', (id, { mode }) => {
    if (!POLYGON_MODES.includes(mode)) return;
    const feature = draw.getSnapshotFeature(id);
    draw.removeFeatures([id]);
    if (feature?.geometry.type === 'Polygon') onDrawnRef.current?.(feature.geometry);
  });
  return draw;
}

/** Keeps one measuring line: a new one replaces the last, and every change reports the line's points. */
function reportMeasure(
  draw: TerraDraw,
  ids: (string | number)[],
  type: string,
  report: ((points: LngLat[]) => void) | undefined,
) {
  if (type === 'delete' || !report) return;
  const line = ids
    .map((id) => draw.getSnapshotFeature(id))
    .find((f) => f?.geometry.type === 'LineString' && f.properties.mode === 'linestring');
  if (line?.geometry.type !== 'LineString') return;
  if (type === 'create') {
    const old = draw.getSnapshot().filter((f) => f.properties.mode === 'linestring' && f.id !== line.id);
    if (old.length) draw.removeFeatures(old.flatMap((f) => (f.id === undefined ? [] : [f.id])));
  }
  const points: LngLat[] = [];
  for (const [lng, lat] of line.geometry.coordinates)
    if (lng !== undefined && lat !== undefined) points.push([lng, lat]);
  report(points);
}
