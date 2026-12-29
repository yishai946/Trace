import type { ProbabilityInfo } from './info';
import { ProbabilityNotices } from './ProbabilityNotices';
import { ProbabilityTooltip } from './ProbabilityTooltip';
import { TransitionNotice } from './TransitionNotice';
import { UpdatingMark } from './updating/UpdatingMark';
import type { ProbabilityToolsState } from './useProbabilityTools';
import styles from './probability.module.css';

export { probabilityInfoOf, type ProbabilityInfo } from './info';
export { BasisPanel } from './BasisPanel';
export { ProbabilityTools } from './ProbabilityTools';
export { useProbabilityTools } from './useProbabilityTools';
export { useProbabilityView } from './useProbabilityView';
export { useStuckUpdate } from './updating/useStuckUpdate';

interface ProbabilityOverlayProps {
  info: ProbabilityInfo;
  tools: ProbabilityToolsState;
}

/**
 * The probability map's status, and the chance of the area under the pointer while inspecting (UC-C23). Nothing explains
 * itself unasked.
 */
export function ProbabilityOverlay({ info, tools }: ProbabilityOverlayProps) {
  const { cell } = tools;
  return (
    <>
      <div className={styles.dock}>
        <ProbabilityNotices info={info} />
        {info.updating && <UpdatingMark />}
        {!info.updating && info.splitting && <UpdatingMark label="מחשב חלוקה לאזורי חיפוש" />}
      </div>
      {info.hasMap && <TransitionNotice basis={info.basis?.basis} />}
      {cell && <ProbabilityTooltip cell={cell} />}
    </>
  );
}
