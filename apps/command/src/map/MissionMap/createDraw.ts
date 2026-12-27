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
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { LngLat } from '@trace/geo';
import { committedPoints } from '../measure';
import { drawStyles, measureStyles, selectStyles } from './drawStyles';
import { validatePolygon } from './polygonValidation';
import { finishFlickDrag } from './flickDrag';
import { guardVertexDrag } from './vertexDragGuard';

export const DRAW_PREFIX = 'td';

interface DrawRefs {
  /** The polygon being reshaped, if any. */
  editFeatureRef: RefObject<string | null>;
  onEditChangeRef: RefObject<((geometry: Polygon) => void) | undefined>;
  onDrawnRef: RefObject<((polygon: Polygon) => void) | undefined>;
  /** The points of the measuring line after each change; empty when it is removed. */
  onMeasureRef: RefObject<((points: LngLat[]) => void) | undefined>;
  /** The measuring line was finished: it stays on the map and the tool ends. */
  onMeasureFinishRef: RefObject<(() => void) | undefined>;
  /** A point was refused because the outline would cross itself. */
  onCrossingRef: RefObject<(() => void) | undefined>;
}

/** Modes that make a mission polygon. */
const POLYGON_MODES = ['polygon', 'rectangle', 'circle'];

/** Terra Draw on the map: a polygon drawing mode and a selection mode with draggable vertices. */
export function createDraw(map: MapLibreMap, themeId: ThemeId, refs: DrawRefs): TerraDraw {
  const { editFeatureRef, onEditChangeRef, onDrawnRef, onMeasureRef, onMeasureFinishRef, onCrossingRef } = refs;
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map: map, prefixId: DRAW_PREFIX }),
    // Escape removes the last point (see escapeDrawing); Terra Draw's own Escape would drop the whole drawing.
    undoRedo: { modeLevel: new TerraDrawModeUndoRedo() },
    modes: [
      new TerraDrawPolygonMode({
        styles: drawStyles(themeId),
        keyEvents: { cancel: null, finish: 'Enter' },
        validation: validatePolygon(() => onCrossingRef.current?.()),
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
  // The map stays still while a vertex of the polygon being reshaped is dragged (the map is removed with its listeners).
  const editedRings = () => {
    const id = editFeatureRef.current;
    const geometry = id ? draw.getSnapshotFeature(id)?.geometry : undefined;
    return geometry?.type === 'Polygon' ? geometry.coordinates.map((ring) => toPoints(ring.slice(0, -1))) : null;
  };
  guardVertexDrag(map, editedRings);
  // A drag of a single pointer move (a flick) still ends where the pointer was lifted.
  finishFlickDrag(map, editedRings);
  // The line being drawn ends in the pointer's position; once finished (Enter or a double click) it does not.
  const measure = { finished: false };
  draw.on('change', (ids, type) => {
    const editId = editFeatureRef.current;
    if (type === 'create') measure.finished = false;
    reportMeasure(draw, { ids, type }, onMeasureRef.current, measure);
    if (type !== 'update' || !editId || !ids.includes(editId)) return;
    const feature = draw.getSnapshotFeature(editId);
    if (feature?.geometry.type === 'Polygon') onEditChangeRef.current?.(feature.geometry);
  });
  // Terra Draw also reports "finish" when a vertex drag ends in select mode; only drawing creates polygons.
  draw.on('finish', (id, { mode }) => {
    if (mode === 'linestring') {
      measure.finished = true;
      const line = draw.getSnapshotFeature(id);
      if (line?.geometry.type === 'LineString') onMeasureRef.current?.(toPoints(line.geometry.coordinates));
      onMeasureFinishRef.current?.();
    }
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
  { ids, type }: { ids: (string | number)[]; type: string },
  report: ((points: LngLat[]) => void) | undefined,
  measure: { finished: boolean },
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
  report(committedPoints(toPoints(line.geometry.coordinates), measure.finished));
}

function toPoints(coordinates: readonly (readonly number[])[]): LngLat[] {
  const points: LngLat[] = [];
  for (const [lng, lat] of coordinates) if (lng !== undefined && lat !== undefined) points.push([lng, lat]);
  return points;
}
