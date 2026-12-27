import { Button } from '../../components/Button';
import { AREA_OF_TIER, TIER_NAMES, type ProbabilityInfo } from './info';
import { percentOf } from './percent';
import styles from './probability.module.css';

interface ProbabilityLegendProps {
  info: ProbabilityInfo;
  /** The heat is drawn, so its key is shown. */
  heat: boolean;
  /** Opens "what is this based on" (UC-C24). */
  onBasis?: () => void;
}

/**
 * The key to the probability map, and what is wrong with it: a gradient from the least to the most likely, the
 * priority tiers, where the book's data ends, and the chance that the person is outside the map. It reads as a
 * relative priority and a recommendation, never as where the person is.
 */
export function ProbabilityLegend({ info, heat, onBasis }: ProbabilityLegendProps) {
  if (!info.hasMap && info.notices.length === 0) return null;
  return (
    <section className={styles.legend} aria-label="מקרא מפת ההסתברות">
      {heat && info.hasMap && (
        <>
          <h2 className={styles.title}>עדיפות חיפוש יחסית</h2>
          <div className={styles.scale} aria-hidden="true" />
          <div className={styles.ticks}>
            <span>{TIER_NAMES.low}</span>
            <span>{TIER_NAMES.medium}</span>
            <span>{TIER_NAMES.high}</span>
            <span>{TIER_NAMES.veryHigh}</span>
          </div>
          <p className={styles.explain}>
            הצבע לפי קווי ה־Containment: {TIER_NAMES.veryHigh} {AREA_OF_TIER.veryHigh}, {TIER_NAMES.high}{' '}
            {AREA_OF_TIER.high}, {TIER_NAMES.medium} {AREA_OF_TIER.medium}. כל קו סוגר את האזור הקטן ביותר שמחזיק את
            אותו חלק מההסתברות.
          </p>
          <p className={styles.explain}>
            המלצה לפי נתוני הספר ולא מיקום הנעדר.
            {info.rowProbability !== null && ` מחוץ למפה (ROW): ${percentOf(info.rowProbability)}.`}
          </p>
          <p className={styles.explain}>אזורים מעבר לרדיוס 95% של הספר (עד 20% נוספים) הם הערכה שלנו.</p>
          {onBasis && (
            <Button variant="secondary" size="sm" onPress={onBasis}>
              על מה זה מבוסס
            </Button>
          )}
        </>
      )}
      {info.notices.map((notice) => (
        <p key={notice.text} className={notice.kind === 'warning' ? styles.warning : styles.note} role="status">
          {notice.text}
        </p>
      ))}
    </section>
  );
}
