import type { LngLat } from '@trace/geo';
import type { ReactNode } from 'react';
import { CheckIcon } from '../../../components/icons';
import { formatCoordinate } from '../newMissionForm';
import { PointSymbol } from './PointSymbol';
import styles from './LocationStep.module.css';

interface PointCardProps {
  kind: 'lkp' | 'rally';
  point: LngLat | null;
  /** The next click on the map sets this point. */
  active: boolean;
  onActivate: () => void;
  /** More fields under the point, shown once it is set. */
  children?: ReactNode;
}

const TITLES = { lkp: 'נראה לאחרונה', rally: 'נקודת כינוס' } as const;

/**
 * One of the two points of the mission. The card that is active is the one the next click on the map sets; pressing a
 * card makes it the active one, also to move a point that is set.
 */
export function PointCard({ kind, point, active, onActivate, children }: PointCardProps) {
  return (
    <section className={styles.card} data-active={active || undefined} aria-label={TITLES[kind]}>
      <button type="button" className={styles.main} aria-pressed={active} onClick={onActivate}>
        <span className={styles.icon}>
          <PointSymbol kind={kind} />
        </span>
        <span className={styles.text}>
          <b>{TITLES[kind]}</b>
          <span className={styles.coords} dir="ltr">
            {point ? `${formatCoordinate(point[1])}, ${formatCoordinate(point[0])}` : undefined}
          </span>
          {!point && <span>{active ? 'לחצו על המפה' : 'לא הוגדרה'}</span>}
        </span>
        {point ? (
          <span className={styles.badge} data-tone="ok">
            <CheckIcon />
            הוגדרה
          </span>
        ) : (
          <span className={styles.badge} data-tone={active ? 'accent' : 'warn'}>
            {active ? 'מסמנים עכשיו' : 'חובה'}
          </span>
        )}
      </button>
      {point && children}
    </section>
  );
}
