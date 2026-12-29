import { BasisPanel } from './BasisPanel';
import type { ProbabilityInfo } from './info';
import { ProbabilityNotices } from './ProbabilityNotices';
import { ProbabilityTooltip } from './ProbabilityTooltip';
import { TransitionNotice } from './TransitionNotice';
import { UpdatingMark } from './updating/UpdatingMark';
import type { ProbabilityToolsState } from './useProbabilityTools';
import styles from './probability.module.css';

export { probabilityInfoOf, type ProbabilityInfo } from './info';
export { ProbabilityTools } from './ProbabilityTools';
export { useProbabilityTools } from './useProbabilityTools';
export { useProbabilityView } from './useProbabilityView';
export { useStuckUpdate } from './updating/useStuckUpdate';

interface ProbabilityOverlayProps {
  info: ProbabilityInfo;
  tools: ProbabilityToolsState;
}

/**
 * The probability map's status, and what its two tools open: the chance of the area under the pointer, and the details
 * of the calculation (UC-C23, UC-C24). Nothing explains itself unasked.
 */
export function ProbabilityOverlay({ info, tools }: ProbabilityOverlayProps) {
  const { detailsOpen, onDetailsChange, cell } = tools;
  return (
    <>
      <div className={styles.dock}>
        {detailsOpen && info.hasMap && <BasisPanel info={info} onClose={() => onDetailsChange(false)} />}
        <ProbabilityNotices info={info} />
        {info.updating && <UpdatingMark />}
        {!info.updating && info.splitting && <UpdatingMark label="מחשב חלוקה לאזורי חיפוש" />}
      </div>
      {info.hasMap && <TransitionNotice basis={info.basis?.basis} />}
      {cell && <ProbabilityTooltip cell={cell} />}
    </>
  );
}
