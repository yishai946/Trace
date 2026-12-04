import type { LngLat, Polygon } from '@trace/geo';
import { useLayoutEffect, useRef, useState } from 'react';
import type { MapTool } from '../MapToolbar';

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
  const changeTool = (next: MapTool) => {
    setMeasurePoints([]);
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
  return { tool, toolRef, changeTool, measurePoints, onMeasureRef, onDrawnRef };
}
