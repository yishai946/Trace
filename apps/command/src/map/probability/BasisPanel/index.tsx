import { TERRAIN_TYPES, TERRAIN_TYPE_LABELS, lpbCategory } from '@trace/domain';
import { Button } from '../../../components/Button';
import { CloseIcon } from '../../../components/icons';
import { dateTimeLabel } from '../../../mission/timeLabel';
import type { ProbabilityInfo } from '../info';
import { percentOf } from '../percent';
import { SOURCE } from './names';
import { DirectionBasis } from './Direction';
import { Distance } from './Distance';
import { Terrain } from './Terrain';
import { Transition } from './Transition';
import styles from './BasisPanel.module.css';

interface BasisPanelProps {
  info: ProbabilityInfo;
  onClose: () => void;
}

/** The details of the calculation, opened on demand (UC-C24): a short card of what went into the map. */
export function BasisPanel({ info, onClose }: BasisPanelProps) {
  const basis = info.basis?.basis;
  const terrainType = TERRAIN_TYPES.find((type) => type === basis?.terrainType);
  return (
    <section className={styles.panel} aria-label="פרטי החישוב">
      <header className={styles.head}>
        <h2 className={styles.title}>פרטי החישוב</h2>
        <Button variant="icon" aria-label="סגור" onPress={onClose}>
          <CloseIcon />
        </Button>
      </header>
      {!basis ? (
        <p className={styles.note}>הפרטים נטענים…</p>
      ) : (
        <>
          <div>
            <p className={styles.subject}>
              {lpbCategory(basis.category)?.nameHe ?? basis.category}
              {terrainType && ` · ${TERRAIN_TYPE_LABELS[terrainType]}`}
            </p>
            <p className={styles.note}>נראה לאחרונה: {dateTimeLabel(basis.lkp.observedAt)}</p>
          </div>
          <Distance distance={basis.distance} />
          <Transition basis={basis} />
          <DirectionBasis direction={basis.direction} />
          <Terrain terrain={basis.terrain} />
          <footer className={styles.footer}>
            <p className={styles.text}>
              {info.searchedShare
                ? `החיפוש הוריד כ־${percentOf(info.searchedShare)} מההסתברות.`
                : 'עוד לא נסרק שטח שמשנה את המפה.'}
              {basis.clues.length > 0 && ` תצפיות במפה: ${basis.clues.length}.`}
            </p>
            {info.updatedAt && <p className={styles.note}>עודכנה: {dateTimeLabel(info.updatedAt)}</p>}
            <p className={styles.note}>{SOURCE}</p>
          </footer>
        </>
      )}
    </section>
  );
}
