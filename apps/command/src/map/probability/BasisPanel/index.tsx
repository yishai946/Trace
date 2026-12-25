import { TERRAIN_TYPES, TERRAIN_TYPE_LABELS, lpbCategory } from '@trace/domain';
import { Button } from '../../../components/Button';
import { CloseIcon } from '../../../components/icons';
import { countOf } from '../../../plural';
import { dateTimeLabel } from '../../../mission/timeLabel';
import type { ProbabilityInfo } from '../info';
import { percentOf } from '../percent';
import { LIMITS } from './names';
import { Terrain } from './Terrain';
import styles from './BasisPanel.module.css';

interface BasisPanelProps {
  info: ProbabilityInfo;
  onClose: () => void;
}

const km = (value: number) => `${Number(value.toFixed(value < 10 ? 1 : 0))}`;

/**
 * "What is this based on" (UC-C24): what went into the probability map, which numbers are the book's and which are our
 * estimate, how much has been searched, and where the recommendation is limited.
 */
export function BasisPanel({ info, onClose }: BasisPanelProps) {
  const response = info.basis;
  const basis = response?.basis;
  const terrainType = TERRAIN_TYPES.find((type) => type === basis?.terrainType);
  const { distance } = basis ?? {};
  return (
    <section className={styles.panel} aria-label="על מה המפה מבוססת">
      <header className={styles.head}>
        <h2 className={styles.title}>על מה המפה מבוססת</h2>
        <Button variant="icon" aria-label="סגור" onPress={onClose}>
          <CloseIcon />
        </Button>
      </header>
      {!basis || !distance ? (
        <p className={styles.note}>פירוט החישוב נטען…</p>
      ) : (
        <>
          <h3 className={styles.heading}>הנעדר והמקום</h3>
          <p className={styles.text}>
            {lpbCategory(basis.category)?.nameHe ?? basis.category}
            {terrainType && ` · ${TERRAIN_TYPE_LABELS[terrainType]}`}
          </p>
          <p className={styles.text}>נראה לאחרונה: {dateTimeLabel(basis.lkp.observedAt)}</p>
          <h3 className={styles.heading}>מרחק מהנקודה, לפי הספר</h3>
          <p className={styles.text}>
            חצי מהנעדרים נמצאו עד {km(distance.percentilesKm[1])} ק״מ, 75% עד {km(distance.percentilesKm[2])}, 95% עד{' '}
            {km(distance.percentilesKm[3])} ק״מ.
          </p>
          <p className={styles.note}>
            עמוד {distance.source.printedPage}
            {distance.cases !== null && ` · ${countOf(distance.cases, 'מקרה אחד', 'מקרים')}`}
            {distance.subgroup && ` · ${distance.subgroup}`}
          </p>
          <h3 className={styles.heading}>מכפילי שטח</h3>
          <Terrain terrain={basis.terrain} />
          {basis.clues.length > 0 && (
            <>
              <h3 className={styles.heading}>רמזים שנכללו</h3>
              <p className={styles.text}>
                {countOf(basis.clues.length, 'תצפית אחת', 'תצפיות')}. עוצמת הרמז היא הערכה שלנו.
              </p>
            </>
          )}
          <h3 className={styles.heading}>חיפוש וחישוב</h3>
          <p className={styles.text}>
            {info.searchedShare
              ? `החיפוש עד עכשיו הוריד כ־${percentOf(info.searchedShare)} מההסתברות בתאי המפה.`
              : 'עוד לא נסרק שטח שמשנה את המפה.'}
          </p>
          {info.calculatedAt && <p className={styles.note}>חושבה: {dateTimeLabel(info.calculatedAt)}</p>}
          {info.updatedAt && info.updatedAt !== info.calculatedAt && (
            <p className={styles.note}>עודכנה: {dateTimeLabel(info.updatedAt)}</p>
          )}
          <p className={styles.limits}>{LIMITS}</p>
        </>
      )}
    </section>
  );
}
