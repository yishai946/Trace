import { TRAVEL_DIRECTIONS, TRAVEL_DIRECTION_LABELS, compassBearing } from '@trace/domain';
import type { ProbabilityBasis } from '@trace/schemas';
import styles from './BasisPanel.module.css';

type Direction = NonNullable<ProbabilityBasis['direction']>;

/** "מזרח" for a compass point, else "76° מצפון": a bearing of a destination is not one of the eight. */
function directionName({ bearingDegrees }: Direction): string {
  const compass = TRAVEL_DIRECTIONS.find((point) => compassBearing(point) === bearingDegrees);
  return compass ? TRAVEL_DIRECTION_LABELS[compass] : `${Math.round(bearingDegrees)}° מצפון`;
}

/** The direction of travel the map was given (#944), and that it did not change the map when the category has no table. */
export function DirectionBasis({ direction }: { direction: Direction | null }) {
  if (!direction) return null;
  const name = directionName(direction);
  return (
    <>
      <h3 className={styles.heading}>כיוון</h3>
      <p className={styles.text}>
        {direction.source === 'destination' ? `אל היעד: ${name}` : name}
        {!direction.table && ' (לא משפיע על המפה בקטגוריה הזאת)'}
      </p>
    </>
  );
}
