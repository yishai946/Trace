import type { LngLat, Polygon } from '@trace/geo';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MapTool } from '../MapToolbar';

const CROSSING_NOTICE_MS = 5000;

/**
 * The active map tool, the measuring line's points, and the refs Terra Draw and the map events read.
 * A new tool starts with no measurement on screen; a closed polygon ends the drawing tool.
 */
export function useMapTool(onPolygonDrawn: ((polygon: Polygon) => void) | undefined) {
  const [tool, setTool] = useState<MapTool>('select');
  const [measurePoints, setMeasurePoints] = useState<LngLat[]>([]);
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
  const changeTool = (next: MapTool) => {
    setMeasurePoints([]);
    setCrossings(0);
    setTool(next);
  };
  useLayoutEffect(() => {
    toolRef.current = tool;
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
    crossing: crossings > 0,
    drawCallbacks: { onMeasureRef, onDrawnRef, onCrossingRef },
  };
}
