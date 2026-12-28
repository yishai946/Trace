import type { LngLat, Polygon } from '@trace/geo';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import type { GeoJSONStoreFeatures, TerraDraw } from 'terra-draw';
import type { MapTool } from '../MapToolbar';
import { escapeDrawing } from './drawEscape';
import { useLatestRef } from './useLatestRef';

interface DrawModeInput {
  drawRef: RefObject<TerraDraw | null>;
  mapRef: RefObject<MapLibreMap | null>;
  /** Set to the id of the polygon being reshaped while editing, null otherwise. */
  editFeatureRef: RefObject<string | null>;
  ready: boolean;
  /** The polygon whose boundary is being reshaped. */
  editing: { polygonId: string; geometry: Polygon } | null | undefined;
  tool: MapTool;
  measure: {
    /** A finished measuring line stays on the map: it is not cleared with the tool. */
    kept: boolean;
    /** The finished line's points: drawn again when the map comes back with one that Terra Draw does not have. */
    points: readonly LngLat[];
    /** Sets the line's points again after it was restored: Terra Draw reports a created line as one still being drawn. */
    onRestored: (points: LngLat[]) => void;
    /** Changes each time a measurement is started, even while the measure tool is already on. */
    run: number;
  };
  /** A click on the map places a point: the cursor is a crosshair. */
  placing: boolean;
  /** Ends the drawing tool. */
  onExitDrawing: () => void;
}

/** The Terra Draw mode of each tool. */
const DRAW_MODE: Record<MapTool, string> = {
  select: 'static',
  polygon: 'polygon',
  rectangle: 'rectangle',
  circle: 'circle',
  measure: 'linestring',
};

const isMeasureFeature = (f: { properties: { mode?: unknown } }) => f.properties.mode === 'linestring';

/** Puts a finished measuring line back into Terra Draw, when the map was mounted again and it is gone. */
function restoreMeasure(draw: TerraDraw, points: readonly LngLat[], report: (points: LngLat[]) => void) {
  if (points.length < 2 || draw.getSnapshot().some(isMeasureFeature)) return;
  draw.addFeatures([
    {
      id: crypto.randomUUID(),
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: points.map((p) => [...p]) },
      properties: { mode: 'linestring' },
    },
  ]);
  report([...points]);
}

/** Removes the measuring line. */
function clearMeasure(draw: TerraDraw) {
  const ids = draw
    .getSnapshot()
    .flatMap((f) => (f.properties.mode === 'linestring' && f.id !== undefined ? [f.id] : []));
  if (ids.length) draw.removeFeatures(ids);
}

const isTextField = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;

/** What Terra Draw does for the current tool: drawing, reshaping a boundary, or nothing; and the cursor to match. */
export function useDrawMode({
  drawRef,
  mapRef,
  editFeatureRef,
  ready,
  editing,
  tool,
  measure,
  placing,
  onExitDrawing,
}: DrawModeInput) {
  // Boundary editing: the polygon moves into Terra Draw with draggable vertices while `editing` is set.
  const editingId = editing?.polygonId ?? null;
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || !ready || !editing) return;
    // Terra Draw refuses a polygon with holes: it edits the outer border, and each hole is shown beside it as a fixed
    // outline (the inner level of a ring, which the commander does not reshape).
    const [outer = [], ...holes] = editing.geometry.coordinates;
    const featureId = crypto.randomUUID();
    const holeIds = holes.map(() => crypto.randomUUID());
    const polygon = (id: string, ring: typeof outer, hole: boolean): GeoJSONStoreFeatures => ({
      id,
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [ring] },
      properties: { mode: 'polygon', hole },
    });
    draw.addFeatures([
      ...holes.map((ring, i) => polygon(holeIds[i] ?? featureId, ring, true)),
      polygon(featureId, outer, false),
    ]);
    editFeatureRef.current = featureId;
    draw.setMode('select');
    draw.selectFeature(featureId);
    return () => {
      editFeatureRef.current = null;
      if (draw.enabled) draw.removeFeatures([featureId, ...holeIds]);
    };
    // Only a new polygon restarts editing; geometry updates come from the editor itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `editing` is read once per polygon: its geometry changes come from the editor
  }, [ready, editingId]);

  const measureRef = useLatestRef(measure);

  // While editing, the effect above owns the mode.
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || !ready || editingId) return;
    // The measuring line lives while the tool is on, and after it is finished until it is deleted; a new start drops it.
    draw.setMode('static');
    if (tool === 'measure' || !measure.kept) clearMeasure(draw);
    else restoreMeasure(draw, measureRef.current.points, measureRef.current.onRestored);
    draw.setMode(DRAW_MODE[tool]);
    const canvas = mapRef.current?.getCanvas();
    if (canvas) canvas.style.cursor = tool === 'select' ? '' : 'crosshair';
  }, [drawRef, mapRef, ready, tool, measure.kept, measure.run, measureRef, editingId]);

  // Placing a point shows a crosshair over the whole map.
  useEffect(() => {
    const canvas = mapRef.current?.getCanvas();
    if (!canvas || !ready || tool !== 'select' || editingId) return;
    canvas.style.cursor = placing ? 'crosshair' : '';
  }, [mapRef, ready, placing, tool, editingId]);

  // Escape while drawing removes the last point; with none left it ends the tool (shapes have no point to remove).
  useEffect(() => {
    if (!ready || editingId || tool === 'select') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const draw = drawRef.current;
      // Escape typed in a field belongs to the field.
      if (e.key !== 'Escape' || !draw || e.defaultPrevented || isTextField(e.target)) return;
      escapeDrawing(draw, onExitDrawing);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawRef, ready, tool, editingId, onExitDrawing]);
}
