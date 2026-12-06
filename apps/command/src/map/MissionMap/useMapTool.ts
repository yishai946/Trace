import type { LngLat, Polygon } from '@trace/geo';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MapTool } from '../MapToolbar';

const CROSSING_NOTICE_MS = 5000;

/**
 * The active map tool, the measuring line's points, and the refs Terra Draw and the map events read.
 * A finished measurement stays on the map until it is deleted or a new one starts; an unfinished one is dropped with
 * its tool. A closed polygon ends the drawing tool.
 */
export function useMapTool(onPolygonDrawn: ((polygon: Polygon) => void) | undefined) {
  const [tool, setTool] = useState<MapTool>('select');
  const [measurePoints, setMeasurePoints] = useState<LngLat[]>([]);
  // The measuring line was finished (Enter or a double click) and stays on the map.
  const [measureKept, setMeasureKept] = useState(false);
  const toolRef = useRef<MapTool>('select');
  const onDrawnRef = useRef(onPolygonDrawn);
  // The state setter is stable, so Terra Draw can be handed it once.
  const onMeasureRef = useRef<(points: LngLat[]) => void>(setMeasurePoints);
  // The last point was refused for crossing a line; the message fades by itself.
  // A counter, so each refusal restarts the fade.
  const [crossings, setCrossings] = useState(0);
  const onCrossingRef = useRef<() => void>(() => setCrossings((n) => n + 1));
  useEffect(() => {
    if (!crossings) return;
    const timer = setTimeout(() => setCrossings(0), CROSSING_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [crossings]);
  const clearMeasure = useCallback(() => {
    setMeasurePoints([]);
    setMeasureKept(false);
  }, []);
  // Counts the starts of a measurement, so choosing "measure" again while measuring starts a new line.
  const [measureRun, setMeasureRun] = useState(0);
  const changeTool = (next: MapTool) => {
    if (!measureKept || next === 'measure') clearMeasure();
    if (next === 'measure') setMeasureRun((n) => n + 1);
    setCrossings(0);
    setTool(next);
  };
  const keepMeasure = () => {
    setMeasureKept(true);
    setTool('select');
  };
  const onMeasureFinishRef = useRef(keepMeasure);
  useLayoutEffect(() => {
    toolRef.current = tool;
    onMeasureFinishRef.current = keepMeasure;
    onDrawnRef.current =
      onPolygonDrawn &&
      ((polygon) => {
        onPolygonDrawn(polygon);
        changeTool('select');
      });
  });
  return {
    tool,
    toolRef,
    changeTool,
    measurePoints,
    measureKept,
    measureRun,
    clearMeasure,
    crossing: crossings > 0,
    drawCallbacks: { onMeasureRef, onMeasureFinishRef, onDrawnRef, onCrossingRef },
  };
}
