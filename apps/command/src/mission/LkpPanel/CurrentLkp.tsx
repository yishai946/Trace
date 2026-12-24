import type { LkpPoint, Mission } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { ChevronIcon } from '../../components/icons';
import { timeLabelWithDate } from '../timeLabel';
import styles from './LkpPanel.module.css';
import { coordinates } from './lkpText';

interface CurrentLkpProps {
  mission: Mission;
  /** The mission's LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  /** Centers the map on the point; without it the button is left out. */
  onShowOnMap?: () => void;
}

/** The current LKP pinned at the top of the panel, with the points before it folded under it. */
export function CurrentLkp({ mission, lkps, onShowOnMap }: CurrentLkpProps) {
  const [open, setOpen] = useState(false);
  const current = lkps?.find((p) => p.current);
  const history = lkps?.filter((p) => !p.current) ?? [];
  const point = current ?? mission.lkp;
  return (
    <div className={styles.section}>
      <section className={styles.pinned} aria-label="נראה לאחרונה נוכחי">
        <div className={styles.titleRow}>
          <h2 className={styles.title}>נראה לאחרונה נוכחי</h2>
          <span className={styles.badge} data-tone="accent">
            פעיל
          </span>
        </div>
        <div className={styles.pinnedTimeRow}>
          <span className={`${styles.pinnedTime} ${styles.num}`}>{timeLabelWithDate(point?.observedAt ?? '')}</span>
          {onShowOnMap && (
            <Button size="sm" variant="secondary" onPress={onShowOnMap}>
              מקד במפה
            </Button>
          )}
        </div>
        <div className={styles.pinnedFacts}>
          <span className={styles.num} dir="ltr">
            {coordinates(point?.position ?? mission.rallyPoint)}
          </span>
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
        {open &&
          (history.length === 0 ? (
            <p className={styles.hint}>אין נקודות נראה לאחרונה קודמות.</p>
          ) : (
            <ul className={styles.history} aria-label="היסטוריה">
              {history.map((previous) => (
                <li key={previous.id}>
                  <span className={`${styles.historyText} ${styles.num}`} dir="ltr">
                    {coordinates(previous.position)}
                  </span>
                  <span className={`${styles.meta} ${styles.num}`}>{timeLabelWithDate(previous.observedAt)}</span>
                </li>
              ))}
            </ul>
          ))}
      </section>
    </div>
  );
}
