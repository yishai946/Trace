import { countOf } from '../../plural';
import { AREA_OF_TIER, tierOf, TIER_NAMES, type ProbabilityInfo } from './info';
import { israelFitText } from './fit';
import { percentOf } from './percent';
import type { HoveredCell } from './useProbabilityTooltip';
import styles from './probability.module.css';

interface ProbabilityTooltipProps {
  cell: HoveredCell;
  info: ProbabilityInfo;
}

/** The numbers behind one cell of the probability map: its chance, its priority, and what shaped it. */
export function ProbabilityTooltip({ cell, info }: ProbabilityTooltipProps) {
  const tier = tierOf(cell.p, info.tierMinimums);
  const weighted = Math.abs(cell.weight - 1) > 0.005;
  return (
    <div className={styles.tooltip} style={{ left: cell.x, top: cell.y }} role="status">
      <strong>סיכוי באזור הזה: {percentOf(cell.p)}</strong>
      <span>
        עדיפות: {TIER_NAMES[tier]} · {AREA_OF_TIER[tier]}
      </span>
      {weighted && (
        <span>
          השטח {cell.weight > 1 ? 'מעלה' : 'מוריד'} את הסיכוי פי {cell.weight.toFixed(2)}
          {info.terrainCases !== null && ` (לפי ${countOf(info.terrainCases, 'מקרה אחד', 'מקרים')} בספר)`}
        </span>
      )}
      {israelFitText(info.basis?.basis.distance) && <span>{israelFitText(info.basis?.basis.distance)}</span>}
      {cell.estimate && <span className={styles.estimate}>הערכה שלנו: מעבר לטווח של הספר</span>}
    </div>
  );
}
