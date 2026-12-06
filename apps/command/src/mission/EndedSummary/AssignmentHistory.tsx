import type { AssignmentRecord } from '@trace/schemas';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import { formatEventTime, spansDaysOf } from '../timelineEvent';
import styles from './EndedSummary.module.css';

interface AssignmentHistoryProps {
  /** Undefined while the history loads or when it failed. */
  assignments: AssignmentRecord[] | undefined;
  /** Opens the searcher's panel, which outlines the cells they covered on the map (decision 103). */
  onOpenSearcher: (participantId: string) => void;
}

/** Who searched where and when (decision 53), with a way to see the ground each searcher covered. */
export function AssignmentHistory({ assignments, onOpenSearcher }: AssignmentHistoryProps) {
  const withDate = spansDaysOf(
    (assignments ?? []).flatMap((a) => (a.endedAt ? [a.assignedAt, a.endedAt] : [a.assignedAt])),
  );
  const range = (a: AssignmentRecord) =>
    `${formatEventTime(a.assignedAt, withDate)} – ${a.endedAt ? formatEventTime(a.endedAt, withDate) : 'עד סוף המסע'}`;
  return (
    <section className={styles.section} aria-label="היסטוריית שיבוץ">
      <p className={styles.label}>היסטוריית שיבוץ וכיסוי</p>
      {!assignments ? (
        <p className={styles.note}>הנתונים אינם זמינים כרגע.</p>
      ) : assignments.length === 0 ? (
        <p className={styles.note}>לא בוצעו שיבוצים במסע.</p>
      ) : (
        <ul className={styles.list}>
          {assignments.map((a) => (
            <li key={a.id} className={styles.assignment}>
              <CallsignChip callsign={a.callsign} state="normal" />
              <span>
                {a.name}, {a.polygonName}
                <bdi className={styles.range}>{range(a)}</bdi>
              </span>
              <Button
                variant="secondary"
                aria-label={`שטח שכוסה ${a.name}, ${a.polygonName}`}
                onPress={() => onOpenSearcher(a.participantId)}
              >
                שטח שכוסה
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
