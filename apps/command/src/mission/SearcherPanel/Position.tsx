import type { Participant } from '@trace/schemas';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import { timeLabelWithDate } from '../timeLabel';
import styles from './SearcherPanel.module.css';

interface PositionProps {
  position: Participant['position'];
  /** When the position was taken, shown when it is not live: a later battery report does not make it newer. */
  takenAt: string | null;
}

/** The searcher's coordinates, and for a last known position the time it was taken. */
export function Position({ position, takenAt }: PositionProps) {
  if (!position) return 'אין עדיין';
  const [lng, lat] = position;
  return (
    <>
      <span dir="ltr" className={styles.coordinates}>
        {formatCoordinate(lat)}, {formatCoordinate(lng)}
      </span>
      {takenAt && (
        <span className={styles.sub}>
          {' '}
          מ־<time dateTime={takenAt}>{timeLabelWithDate(takenAt)}</time>
        </span>
      )}
    </>
  );
}
