import type { ProbabilityBasis } from '@trace/schemas';
import { GROUND_NAMES } from './names';
import styles from './BasisPanel.module.css';

/** How many kinds of ground the panel names. */
const NAMED = 3;

/** In a few words, the kinds of ground that raise the chance most; the weights themselves are not shown (UC-C24). */
export function Terrain({ terrain }: { terrain: ProbabilityBasis['terrain'] }) {
  if (terrain.status === 'missing') {
    return <p className={styles.warning}>אין נתוני תבליט וכיסוי קרקע: המפה לפי מרחק בלבד.</p>;
  }
  const raising = Object.entries(terrain.classes)
    .filter(
      ([ground, weight]) =>
        ground in GROUND_NAMES && ground !== 'unknown' && ground !== 'ground' && weight.multiplier > 1.005,
    )
    .sort(([, a], [, b]) => b.multiplier - a.multiplier)
    .slice(0, NAMED)
    .map(([ground]) => GROUND_NAMES[ground]);
  return (
    <>
      {raising.length > 0 && (
        <>
          <h3 className={styles.heading}>שטח שמעלה את הסיכוי</h3>
          <p className={styles.text}>{raising.join(', ')}</p>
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
