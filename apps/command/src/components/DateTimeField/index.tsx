import { useId } from 'react';
import { DatePart } from './DatePart';
import styles from './DateTimeField.module.css';
import { TimePart } from './TimePart';
import { useDateTimeParts } from './useDateTimeParts';

export interface DateTimeFieldProps {
  label: string;
  /**
   * Splits the field in two, each with a label of its own above it: `label` names the date and this names the time
   * (the mission details). Each part then takes the width of its content, set by `--date-w` and `--time-w`.
   */
  timeLabel?: string;
  /** `YYYY-MM-DDTHH:mm` in the commander's time zone, or empty. */
  value: string;
  onChange: (value: string) => void;
  /**
   * Reports a field with only one of the two as `YYYY-MM-DDT` or `THH:mm` instead of empty, so an optional time can be
   * refused rather than dropped.
   */
  keepHalf?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
  /** The value is shown and cannot be changed (an ended mission). */
  isReadOnly?: boolean;
}

/**
 * A date and a time as two fields side by side (React Aria DatePicker and TimeField), in Hebrew with a 24-hour clock.
 * The time reads left to right even in the RTL form, so 14:30 is not shown as 30:14.
 */
export function DateTimeField({
  label,
  timeLabel,
  value,
  onChange,
  keepHalf,
  isInvalid,
  errorMessage,
  isReadOnly,
}: DateTimeFieldProps) {
  const { date, time, timePartial, setDate, setTime, setDatePartial, setTimePartial } = useDateTimeParts(
    value,
    onChange,
    keepHalf,
  );
  const errorId = useId();
  const hasError = Boolean(isInvalid && errorMessage);
  const error = hasError && (
    <p id={errorId} className={styles.error} role="alert">
      {errorMessage}
    </p>
  );
  const common = { isInvalid, isReadOnly, describedBy: hasError ? errorId : undefined };
  if (timeLabel) {
    return (
      <div className={styles.split}>
        <div className={styles.row}>
          <DatePart
            label={label}
            visibleLabel
            className={styles.splitDate}
            value={date}
            onChange={setDate}
            onPartial={setDatePartial}
            {...common}
          />
          <TimePart
            label={timeLabel}
            visibleLabel
            className={styles.splitTime}
            value={time}
            onChange={setTime}
            onPartial={setTimePartial}
            isPartial={timePartial}
            {...common}
          />
        </div>
        {error}
      </div>
    );
  }
  return (
    <div className={styles.field} role="group" aria-label={label}>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      <div className={styles.row}>
        <DatePart
          label={`תאריך, ${label}`}
          className={styles.date}
          value={date}
          onChange={setDate}
          onPartial={setDatePartial}
          {...common}
        />
        <TimePart
          label={`שעה, ${label}`}
          value={time}
          onChange={setTime}
          onPartial={setTimePartial}
          isPartial={timePartial}
          {...common}
        />
      </div>
      {error}
    </div>
  );
}
