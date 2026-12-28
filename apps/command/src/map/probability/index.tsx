import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState, type RefObject } from 'react';
import { BasisPanel } from './BasisPanel';
import type { ProbabilityInfo } from './info';
import { ProbabilityNotices } from './ProbabilityNotices';
import { ProbabilityTools } from './ProbabilityTools';
import { ProbabilityTooltip } from './ProbabilityTooltip';
import { TransitionNotice } from './TransitionNotice';
import { UpdatingMark } from './updating/UpdatingMark';
import { useProbabilityTooltip } from './useProbabilityTooltip';
import styles from './probability.module.css';
import type { ProbabilityView } from '@trace/map';

export { probabilityInfoOf, type ProbabilityInfo } from './info';
export { useProbabilityView } from './useProbabilityView';
export { useStuckUpdate } from './updating/useStuckUpdate';

interface ProbabilityOverlayProps {
  mapRef: RefObject<MapLibreMap | null>;
  ready: boolean;
  info: ProbabilityInfo;
  view: ProbabilityView;
}

/**
 * The probability map's status, and the two controls that explain it on demand: inspecting an area under the pointer,
 * and the details of the calculation (UC-C23, UC-C24). Nothing explains itself unasked; Escape ends inspecting.
 */
export function ProbabilityOverlay({ mapRef, ready, info, view }: ProbabilityOverlayProps) {
  const [inspecting, setInspecting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const available = info.hasMap && view.heat;
  const cell = useProbabilityTooltip(mapRef, ready, available && inspecting);
  useEffect(() => {
    if (!inspecting) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setInspecting(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [inspecting]);
  return (
    <>
      <div className={styles.dock}>
        <ProbabilityNotices info={info} />
        {info.updating && <UpdatingMark />}
        {!info.updating && info.splitting && <UpdatingMark label="מחשב חלוקה לאזורי חיפוש" />}
        {info.hasMap && (
          <ProbabilityTools
            inspecting={available && inspecting}
            inspectDisabled={!view.heat}
            onInspectingChange={setInspecting}
            detailsOpen={detailsOpen}
            onDetailsChange={setDetailsOpen}
          />
        )}
      </div>
      {detailsOpen && info.hasMap && <BasisPanel info={info} onClose={() => setDetailsOpen(false)} />}
      {info.hasMap && <TransitionNotice basis={info.basis?.basis} />}
      {cell && <ProbabilityTooltip cell={cell} />}
    </>
  );
}
