import type { ProbabilityView } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState, type RefObject } from 'react';
import type { ProbabilityInfo } from './info';
import { useProbabilityTooltip } from './useProbabilityTooltip';

/**
 * The state of the probability map's two tools: inspecting an area under the pointer (Escape ends it), and the details
 * of the calculation. Held above both the buttons, which sit in the map's navigation column, and what they open.
 */
export function useProbabilityTools(
  mapRef: RefObject<MapLibreMap | null>,
  ready: boolean,
  info: ProbabilityInfo | undefined,
  view: ProbabilityView,
) {
  const [inspectOn, setInspecting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const inspecting = inspectOn && !!info?.hasMap && view.heat;
  const cell = useProbabilityTooltip(mapRef, ready, inspecting);
  useEffect(() => {
    if (!inspectOn) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setInspecting(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [inspectOn]);
  return {
    inspecting,
    inspectDisabled: !view.heat,
    onInspectingChange: setInspecting,
    detailsOpen,
    onDetailsChange: setDetailsOpen,
    cell,
  };
}

export type ProbabilityToolsState = ReturnType<typeof useProbabilityTools>;
