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

/** The details of the calculation, opened on demand (UC-C24): what went into the map, and only the warnings that matter. */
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
          <h3 className={styles.heading}>נעדר</h3>
          <p className={styles.text}>
            {lpbCategory(basis.category)?.nameHe ?? basis.category}
            {terrainType && ` · ${TERRAIN_TYPE_LABELS[terrainType]}`}
          </p>
          <p className={styles.note}>נראה לאחרונה: {dateTimeLabel(basis.lkp.observedAt)}</p>
          <Distance distance={basis.distance} />
          <Transition basis={basis} />
          <DirectionBasis direction={basis.direction} />
          <Terrain terrain={basis.terrain} />
          {basis.clues.length > 0 && <p className={styles.note}>תצפיות במפה: {basis.clues.length}</p>}
          <h3 className={styles.heading}>חיפוש</h3>
          <p className={styles.text}>
            {info.searchedShare
              ? `החיפוש הוריד כ־${percentOf(info.searchedShare)} מההסתברות.`
              : 'עוד לא נסרק שטח שמשנה את המפה.'}
          </p>
          {info.updatedAt && <p className={styles.note}>עודכנה: {dateTimeLabel(info.updatedAt)}</p>}
          <p className={styles.limits}>{SOURCE}</p>
        </>
      )}
    </section>
  );
}
