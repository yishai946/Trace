import type { ProbabilityBasis } from '@trace/schemas';
import { GROUND_NAMES } from './names';
import styles from './BasisPanel.module.css';

/** The terrain multipliers that moved the map. */
export function Terrain({ terrain }: { terrain: ProbabilityBasis['terrain'] }) {
  if (terrain.status === 'missing') {
    return <p className={styles.warning}>אין נתוני תבליט וכיסוי קרקע: המפה לפי מרחק בלבד.</p>;
  }
  const rows = Object.entries(terrain.classes)
    .filter(([, weight]) => Math.abs(weight.multiplier - 1) > 0.005)
    .sort(([, a], [, b]) => b.multiplier - a.multiplier);
  return (
    <>
      {rows.length > 0 && (
        <>
          <h3 className={styles.heading}>שטח</h3>
          <ul className={styles.list}>
            {rows.map(([ground, weight]) => (
              <li key={ground}>
                {GROUND_NAMES[ground] ?? ground}: פי {weight.multiplier.toFixed(2)}
              </li>
            ))}
          </ul>
        </>
      )}
      {(!terrain.layers.slope || !terrain.layers.landCover) && (
        <p className={styles.warning}>
          חסרה שכבה: {!terrain.layers.slope && 'שיפוע'}
          {!terrain.layers.slope && !terrain.layers.landCover && ' ו'}
          {!terrain.layers.landCover && 'כיסוי קרקע'}.
        </p>
      )}
    </>
  );
}
