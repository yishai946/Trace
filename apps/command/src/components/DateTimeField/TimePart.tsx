import type { Time } from '@internationalized/date';
import { DateInput, DateSegment, TimeField } from 'react-aria-components';
import styles from './DateTimeField.module.css';
import { PartialReport } from './PartialReport';
import { TimeListPicker } from './TimeListPicker';

interface TimePartProps {
  /** The accessible name; also shown above the field when `visibleLabel` is set. */
  label: string;
  visibleLabel?: boolean;
  className?: string;
  value: Time | null;
  onChange: (value: Time | null) => void;
  /** Whether the time shown is only partly filled. */
  onPartial: (partial: boolean) => void;
  /** The list then starts from nothing, so an erased hour or minute does not come back with a pick. */
  isPartial?: boolean;
  isInvalid?: boolean;
  isReadOnly?: boolean;
  /** The id of the field's error message, so a screen reader reads it with the input. */
  describedBy?: string;
}

/** The time of a DateTimeField: a 24-hour TimeField read left to right, with a list of hours and minutes beside it. */
export function TimePart({
  label,
  visibleLabel,
  className,
  value,
  onChange,
  onPartial,
  isPartial,
  isInvalid,
  isReadOnly,
  describedBy,
}: TimePartProps) {
  const field = (
    <div className={styles.group} data-invalid={isInvalid || undefined}>
      <TimeField
        aria-describedby={describedBy}
        aria-label={label}
        granularity="minute"
        hourCycle={24}
        shouldForceLeadingZeros
        value={value}
        onChange={onChange}
        isInvalid={isInvalid}
        isReadOnly={isReadOnly}
        className={styles.timeField}
      >
        <DateInput className={styles.input} dir="ltr">
          {(segment) => (
            <>
              {segment.type === 'hour' && <PartialReport onPartial={onPartial} />}
              <DateSegment className={styles.segment} segment={segment} />
            </>
          )}
        </DateInput>
      </TimeField>
      {!isReadOnly && <TimeListPicker time={isPartial ? null : value} onChange={onChange} />}
    </div>
  );
  if (!visibleLabel) return <div className={[styles.time, className].filter(Boolean).join(' ')}>{field}</div>;
  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      {field}
    </div>
  );
}
