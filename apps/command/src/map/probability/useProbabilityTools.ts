import type { ProbabilityView } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState, type RefObject } from 'react';
import type { ProbabilityInfo } from './info';
import { useProbabilityTooltip } from './useProbabilityTooltip';

/**
 * The state of inspecting an area under the pointer (Escape ends it). Held above both the button, which sits in the
 * map's navigation column, and the tooltip it opens.
 */
export function useProbabilityTools(
  mapRef: RefObject<MapLibreMap | null>,
  ready: boolean,
  info: ProbabilityInfo | undefined,
  view: ProbabilityView,
) {
  const [inspectOn, setInspecting] = useState(false);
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
    cell,
  };
}

export type ProbabilityToolsState = ReturnType<typeof useProbabilityTools>;
