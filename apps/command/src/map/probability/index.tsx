import type { Map as MapLibreMap } from 'maplibre-gl';
import { useState, type RefObject } from 'react';
import { BasisPanel } from './BasisPanel';
import type { ProbabilityInfo } from './info';
import { ProbabilityLegend } from './ProbabilityLegend';
import { ProbabilityTooltip } from './ProbabilityTooltip';
import { TransitionNotice } from './TransitionNotice';
import { useProbabilityTooltip } from './useProbabilityTooltip';
import type { ProbabilityView } from '@trace/map';

export { probabilityInfoOf, tierOf, type ProbabilityInfo, type PriorityTier } from './info';
export { useProbabilityView } from './useProbabilityView';

interface ProbabilityOverlayProps {
  mapRef: RefObject<MapLibreMap | null>;
  ready: boolean;
  info: ProbabilityInfo;
  view: ProbabilityView;
}

/** The probability map's key and notices, and the numbers of the cell under the pointer (UC-C23). */
export function ProbabilityOverlay({ mapRef, ready, info, view }: ProbabilityOverlayProps) {
  const [basisOpen, setBasisOpen] = useState(false);
  const cell = useProbabilityTooltip(mapRef, ready, view.heat && info.hasMap);
  return (
    <>
      <ProbabilityLegend info={info} heat={view.heat} onBasis={() => setBasisOpen(true)} />
      {basisOpen && info.hasMap && <BasisPanel info={info} onClose={() => setBasisOpen(false)} />}
      {info.hasMap && <TransitionNotice basis={info.basis?.basis} />}
      {cell && <ProbabilityTooltip cell={cell} info={info} />}
    </>
  );
}
