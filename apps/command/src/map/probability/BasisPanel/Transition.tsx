import type { ProbabilityBasis } from '@trace/schemas';
import { groundName } from '../fit';
import styles from './BasisPanel.module.css';

/** The transition zone: the map joins the tables of both climates. */
export function Transition({ basis }: { basis: ProbabilityBasis }) {
  const { transition, distance } = basis;
  if (!transition) return null;
  return (
    <p className={styles.note}>
      אזור מעבר: שולבו {groundName(distance)} ו{groundName(transition.alternate)}.
    </p>
  );
}
