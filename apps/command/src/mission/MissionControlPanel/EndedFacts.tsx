import { STOP_REASON_LABELS } from '@trace/domain';
import { formatLatLng } from '@trace/geo';
import type { Mission } from '@trace/schemas';
import { timeLabel } from '../timeLabel';
import styles from './MissionControlPanel.module.css';

/** How an ended mission ended, read-only: where and when the person was found, or why the search stopped. */
export function EndedFacts({ located, stopped }: Pick<Mission, 'located' | 'stopped'>) {
  if (located) {
    return (
      <dl className={styles.facts} aria-label="פרטי האיתור">
        <dt>זמן האיתור</dt>
        <dd>{timeLabel(located.locatedAt)}</dd>
        <dt>מיקום</dt>
        <dd dir="ltr">{formatLatLng(located.position.coordinates)}</dd>
        {located.note && (
          <>
            <dt>הערה</dt>
            <dd>{located.note}</dd>
          </>
        )}
      </dl>
    );
  }
  if (!stopped) return null;
  return (
    <dl className={styles.facts} aria-label="פרטי ההפסקה">
      <dt>סיבה</dt>
      <dd>{STOP_REASON_LABELS[stopped.reason]}</dd>
      <dt>זמן הסיום</dt>
      <dd>{timeLabel(stopped.endedAt)}</dd>
      {stopped.note && (
        <>
          <dt>הערה</dt>
          <dd>{stopped.note}</dd>
        </>
      )}
    </dl>
  );
}
