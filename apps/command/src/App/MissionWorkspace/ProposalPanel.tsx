import { Button } from '../../components/Button';
import { RecommendedAreaPanel } from '../../mission/RecommendedAreaPanel';
import { ZoneChoice } from '../../mission/SmartSplitPanel/ZoneChoice';
import { SmartSplitPanel } from '../../mission/SmartSplitPanel';
import styles from '../App.module.css';
import { DivisionModes } from './DivisionModes';
import type { AreaProposals } from './useAreaProposals';
import type { usePolygonEdit } from './usePolygonEdit';

interface ProposalPanelProps extends AreaProposals {
  polygon: ReturnType<typeof usePolygonEdit>;
  offline: boolean;
}

/** Whether either proposal is open. */
export const isProposalOpen = ({ recommended, smartSplit, division }: AreaProposals) =>
  recommended.open || smartSplit.open || division.choosing;

/** The panel of the proposal that is open, the smart split or the recommended area; nothing when neither is. */
export function ProposalPanel({ recommended, smartSplit, division, polygon, offline }: ProposalPanelProps) {
  const modes = (mode: 'smart' | 'probability' | null) => (
    <DivisionModes
      mode={mode}
      onSmart={() => mode !== 'smart' && smartSplit.start()}
      onProbability={() => mode !== 'probability' && recommended.start()}
    />
  );
  if (division.choosing) {
    return (
      <div className={`${styles.inspector} ${styles.scrolling}`}>
        {modes(null)}
        <ZoneChoice level={division.level} onLevel={division.setLevel} />
        <Button variant="secondary" size="sm" onPress={division.cancel}>
          ביטול
        </Button>
      </div>
    );
  }
  if (smartSplit.open) {
    return (
      <div className={`${styles.inspector} ${styles.scrolling}`}>
        {modes('smart')}
        <SmartSplitPanel
          split={smartSplit}
          busy={smartSplit.saving}
          offline={offline}
          error={smartSplit.error}
          saved={smartSplit.saved}
          onUndo={smartSplit.undo}
          onSave={smartSplit.save}
          level={division.level}
          onLevel={division.setLevel}
        />
      </div>
    );
  }
  if (!recommended.open) return null;
  return (
    <div className={styles.editBar}>
      {modes('probability')}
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
