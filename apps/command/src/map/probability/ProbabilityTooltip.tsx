import { formatSquareKm } from '@trace/map';
import { percentOf } from './percent';
import type { HoveredCell } from './useProbabilityTooltip';
import styles from './probability.module.css';

/** The area under the pointer, as the commander checks it: the chance the whole area holds, and its size. */
export function ProbabilityTooltip({ cell }: { cell: HoveredCell }) {
  return (
    <div className={styles.tooltip} style={{ left: cell.x, top: cell.y }} role="status">
      <strong>{percentOf(cell.p)}</strong>
      <span>{formatSquareKm(cell.areaSquareMeters)}</span>
    </div>
  );
}
