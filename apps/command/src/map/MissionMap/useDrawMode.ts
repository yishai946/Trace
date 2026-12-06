import type { Polygon } from '@trace/geo';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import type { TerraDraw } from 'terra-draw';
import type { MapTool } from '../MapToolbar';
import { escapeDrawing } from './drawEscape';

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
    const featureId = crypto.randomUUID();
    draw.addFeatures([{ id: featureId, type: 'Feature', geometry: editing.geometry, properties: { mode: 'polygon' } }]);
    editFeatureRef.current = featureId;
    draw.setMode('select');
    draw.selectFeature(featureId);
    return () => {
      editFeatureRef.current = null;
      if (draw.enabled) draw.removeFeatures([featureId]);
    };
    // Only a new polygon restarts editing; geometry updates come from the editor itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `editing` is read once per polygon: its geometry changes come from the editor
  }, [ready, editingId]);

  // While editing, the effect above owns the mode.
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || !ready || editingId) return;
    // The measuring line lives while the tool is on, and after it is finished until it is deleted; a new start drops it.
    draw.setMode('static');
    if (tool === 'measure' || !measure.kept) clearMeasure(draw);
    draw.setMode(DRAW_MODE[tool]);
    const canvas = mapRef.current?.getCanvas();
    if (canvas) canvas.style.cursor = tool === 'select' ? '' : 'crosshair';
  }, [drawRef, mapRef, ready, tool, measure.kept, measure.run, editingId]);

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
