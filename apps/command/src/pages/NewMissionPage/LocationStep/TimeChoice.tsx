import { israelDateTimeOf } from '@trace/domain';
import { DateTimeField } from '../../../components/DateTimeField';
import { MESSAGES } from '../newMissionForm';
import styles from './LocationStep.module.css';

const AGO: readonly { label: string; minutes: number }[] = [
  { label: 'עכשיו', minutes: 0 },
  { label: 'לפני שעה', minutes: 60 },
  { label: 'לפני 3 שעות', minutes: 180 },
  { label: 'לפני 6 שעות', minutes: 360 },
];

interface TimeChoiceProps {
  value: string;
  onChange: (value: string) => void;
  inTheFuture: boolean;
}

/** When the missing person was at the last known point: a quick choice of how long ago, or the exact date and time. */
export function TimeChoice({ value, onChange, inTheFuture }: TimeChoiceProps) {
  return (
    <div className={styles.time}>
      <span className={styles.timeLabel} id="lkp-time-label">
        מתי נראה לאחרונה (חובה)
      </span>
      <div className={styles.chips} role="group" aria-labelledby="lkp-time-label">
        {AGO.map(({ label, minutes }) => (
          <button
            key={label}
            type="button"
            className={styles.chip}
            onClick={() => onChange(israelDateTimeOf(new Date(Date.now() - minutes * 60_000)))}
          >
            {label}
          </button>
        ))}
      </div>
      <DateTimeField
        label="תאריך"
        timeLabel="שעה"
        value={value}
        onChange={onChange}
        isInvalid={inTheFuture}
        errorMessage={inTheFuture ? MESSAGES.lkpObservedAtFuture : undefined}
      />
    </div>
  );
}
