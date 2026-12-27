import { TRAVEL_DIRECTIONS, TRAVEL_DIRECTION_LABELS, compassBearing } from '@trace/domain';
import type { ProbabilityBasis } from '@trace/schemas';
import { countOf } from '../../../plural';
import { groundName } from '../fit';
import styles from './BasisPanel.module.css';

type Direction = NonNullable<ProbabilityBasis['direction']>;

/** "מזרח" for a compass point, else "76° מצפון": a bearing of a destination is not one of the eight. */
function directionName({ bearingDegrees }: Direction): string {
  const compass = TRAVEL_DIRECTIONS.find((point) => compassBearing(point) === bearingDegrees);
  return compass ? TRAVEL_DIRECTION_LABELS[compass] : `${Math.round(bearingDegrees)}° מצפון`;
}

/**
 * The direction of travel and what it did to the map (#944): the book's dispersion-angle table, or that the category has
 * none and the direction is only shown. The softening by the number of cases is our estimate.
 */
export function DirectionBasis({ direction }: { direction: Direction | null }) {
  if (!direction) return null;
  const { table, alternate, selection, source } = direction;
  const name = directionName(direction);
  return (
    <>
      <h3 className={styles.heading}>כיוון הליכה</h3>
      {table ? (
        <>
          <p className={styles.text}>
            {source === 'destination'
              ? `הכיוון מהנקודה האחרונה הידועה אל היעד: ${name}. `
              : `כיוון ההליכה שהוגדר: ${name}. `}
            חצי מהנעדרים נמצאו עד {table.anglesDegrees[1]}° מהכיוון, 75% עד {table.anglesDegrees[2]}°, 95% עד{' '}
            {table.anglesDegrees[3]}°. התאים בכיוון קיבלו יותר מהמסה של כל טבעת מרחק, והתאים מאחור פחות.
          </p>
          <p className={styles.note}>
            זווית פיזור · {groundName({ climate: table.climate, terrain: null })} · עמוד {table.source.printedPage}
            {table.cases !== null && ` · ${countOf(table.cases, 'מקרה אחד', 'מקרים')}`}
          </p>
          <p className={styles.note}>
            הכיוון מדויק עד שמונה נקודות מצפן. ככל שיש בספר פחות מקרים השפעת הכיוון מוקטנת: הקטנה זו היא הערכה שלנו.
            {source === 'destination' && ' גזירת הכיוון מהיעד היא הערכה שלנו.'}
          </p>
          {selection === 'replaced' && (
            <p className={styles.warning}>
              אין בספר טבלת זווית פיזור לאקלים של המפה. שימשה במקומה הטבלה של{' '}
              {groundName({ climate: table.climate, terrain: null })}.
            </p>
          )}
          {alternate && (
            <p className={styles.note}>
              באזור המעבר גם המפה השנייה קיבלה כיוון, לפי הטבלה של{' '}
              {groundName({ climate: alternate.climate, terrain: null })} (עמוד {alternate.source.printedPage}).
            </p>
          )}
        </>
      ) : (
        <p className={styles.text}>
          {source === 'destination' ? `הכיוון אל היעד: ${name}.` : `כיוון ההליכה שהוגדר: ${name}.`} אין בספר טבלת זווית
          פיזור לקטגוריה הזאת, ולכן הכיוון מוצג בלבד והמפה לא השתנתה בגללו.
        </p>
      )}
    </>
  );
}
