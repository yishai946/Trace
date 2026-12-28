import { RecommendedAreaPanel } from '../../mission/RecommendedAreaPanel';
import { SmartSplitPanel } from '../../mission/SmartSplitPanel';
import styles from '../App.module.css';
import type { AreaProposals } from './useAreaProposals';
import type { usePolygonEdit } from './usePolygonEdit';

interface ProposalPanelProps extends AreaProposals {
  polygon: ReturnType<typeof usePolygonEdit>;
  offline: boolean;
}

/** Whether either proposal is open. */
export const isProposalOpen = ({ recommended, smartSplit }: AreaProposals) => recommended.open || smartSplit.open;

/** The panel of the proposal that is open, the smart split or the recommended area; nothing when neither is. */
export function ProposalPanel({ recommended, smartSplit, polygon, offline }: ProposalPanelProps) {
  if (smartSplit.open) {
    return (
      <div className={`${styles.inspector} ${styles.scrolling}`}>
        <SmartSplitPanel
          split={smartSplit}
          busy={smartSplit.saving}
          offline={offline}
          error={smartSplit.error}
          saved={smartSplit.saved}
          onUndo={smartSplit.undo}
          onSave={smartSplit.save}
        />
      </div>
    );
  }
  if (!recommended.open) return null;
  return (
    <div className={styles.editBar}>
      <RecommendedAreaPanel
        levels={recommended.levels}
        level={recommended.level}
        onLevel={recommended.setLevel}
        includeInner={recommended.includeInner}
        onIncludeInner={recommended.setIncludeInner}
        pieces={recommended.pieces}
        index={recommended.index}
        onIndex={recommended.setIndex}
        busy={polygon.busy}
        offline={offline}
        error={polygon.error}
        onSave={recommended.save}
        onClose={recommended.close}
      />
    </div>
  );
}
