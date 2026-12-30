import type { LkpPoint, Mission } from '@trace/schemas';
import { Button } from '../../components/Button';
import { ChevronIcon } from '../../components/icons';
import { isRowClick } from '../../components/rowClick';
import { timeLabelWithDate } from '../timeLabel';
import { CoordinatesButton } from './CoordinatesButton';
import styles from './LkpPanel.module.css';
import { PreviousPoints } from './PreviousPoints';
import { useHistoryFold } from './useHistoryFold';

interface CurrentLkpProps {
  mission: Mission;
  /** The mission's LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  /** The point marked on the map: `lkp` for the current one, or the id of an earlier one. */
  selectedId?: string | null;
  /** Shows the current point on the map, by the id its map symbol has. */
  onShowPoint: (id: 'lkp') => void;
}

const inHistory = (target: EventTarget) => target instanceof Element && target.closest('ul') !== null;

/** The current LKP, with the points before it folded under it. */
export function CurrentLkp({ mission, lkps, selectedId = null, onShowPoint }: CurrentLkpProps) {
  const current = lkps?.find((p) => p.current);
  const history = lkps?.filter((p) => !p.current) ?? [];
  const [open, setOpen] = useHistoryFold(history, selectedId);
  const point = current ?? mission.lkp;
  // A click on the card is the pointer shortcut for its coordinates button. The history under it is not the current
  // point, so a click there does nothing.
  return (
    <section
      className={styles.pinned}
      aria-label="נראה לאחרונה נוכחי"
      aria-current={selectedId === 'lkp' ? 'true' : undefined}
      onClick={(event) => isRowClick(event) && !inHistory(event.target) && onShowPoint('lkp')}
    >
      <div className={styles.titleRow}>
        <h2 className={styles.title}>נראה לאחרונה נוכחי</h2>
        <span className={styles.badge} data-tone="accent">
          פעיל
        </span>
      </div>
      <div className={`${styles.pinnedTime} ${styles.num}`}>{timeLabelWithDate(point?.observedAt ?? '')}</div>
      <div className={styles.pinnedFacts}>
        <CoordinatesButton
          point={point?.position ?? mission.rallyPoint}
          what="נראה לאחרונה נוכחי"
          onPress={() => onShowPoint('lkp')}
        />
        <span className={styles.meta}>הוגדר על ידי {current?.setBy ?? '—'}</span>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className={styles.fold}
        aria-expanded={open}
        onPress={() => setOpen((value) => !value)}
      >
        <span className={styles.chevron} data-open={open ? 'true' : undefined} aria-hidden="true">
          <ChevronIcon />
        </span>
        היסטוריית נקודות ({history.length})
      </Button>
      {open && <PreviousPoints points={history} selectedId={selectedId} />}
    </section>
  );
}
