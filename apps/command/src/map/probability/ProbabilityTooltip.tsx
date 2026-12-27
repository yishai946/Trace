import { tierOf, TIER_NAMES, type ProbabilityInfo } from './info';
import { percentOf } from './percent';
import type { HoveredCell } from './useProbabilityTooltip';
import styles from './probability.module.css';

interface ProbabilityTooltipProps {
  cell: HoveredCell;
  info: ProbabilityInfo;
}

/** One cell of the probability map, as the commander inspects it: its chance and its priority, nothing else. */
export function ProbabilityTooltip({ cell, info }: ProbabilityTooltipProps) {
  const tier = tierOf(cell.p, info.tierMinimums);
  return (
    <div className={styles.tooltip} style={{ left: cell.x, top: cell.y }} role="status">
      <strong>{percentOf(cell.p)}</strong>
      <span>עדיפות {TIER_NAMES[tier]}</span>
    </div>
  );
}
