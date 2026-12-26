import { countOf } from '../../../plural';
import type { ProbabilityBasis } from '@trace/schemas';
import { GROUND_NAMES } from './names';
import { OriginTag } from './OriginTag';
import styles from './BasisPanel.module.css';

/** The terrain multipliers that moved the map, each against what the book finds and what the local ground is. */
export function Terrain({ terrain }: { terrain: ProbabilityBasis['terrain'] }) {
  if (terrain.status === 'missing') {
    return (
      <p className={styles.warning}>
        אין נתוני תבליט וכיסוי קרקע לאזור: המפה לפי המרחק בלבד, בלי מכפילי שטח. כל מכפיל הוא 1.
      </p>
    );
  }
  const rows = Object.entries(terrain.classes)
    .filter(([, weight]) => Math.abs(weight.multiplier - 1) > 0.005)
    .sort(([, a], [, b]) => b.multiplier - a.multiplier);
  return (
    <>
      <p className={styles.note}>
        <OriginTag origin={terrain.origin} />
        {terrain.cases !== null && ` · ${countOf(terrain.cases, 'מקרה אחד', 'מקרים')} בטבלה`}
      </p>
      {rows.length === 0 ? (
        <p className={styles.note}>אף שטח לא שינה את ההסתברות באזור הזה.</p>
      ) : (
        <ul className={styles.list}>
          {rows.map(([ground, weight]) => (
            <li key={ground}>
              {GROUND_NAMES[ground] ?? ground}: פי {weight.multiplier.toFixed(2)}
            </li>
          ))}
        </ul>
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
