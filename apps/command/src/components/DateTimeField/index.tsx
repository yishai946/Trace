import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  Popover,
  TimeField,
} from 'react-aria-components';
import styles from './DateTimeField.module.css';
import { TimeListPicker } from './TimeListPicker';
import { useDateTimeParts } from './useDateTimeParts';

export interface DateTimeFieldProps {
  label: string;
  /** `YYYY-MM-DDTHH:mm` in the commander's time zone, or empty. */
  value: string;
  onChange: (value: string) => void;
  isInvalid?: boolean;
  errorMessage?: string;
  /** The value is shown and cannot be changed (an ended mission). */
  isReadOnly?: boolean;
}

/**
 * A date and a time as two fields side by side (React Aria DatePicker and TimeField), in Hebrew with a 24-hour clock.
 * The time reads left to right even in the RTL form, so 14:30 is not shown as 30:14.
 */
export function DateTimeField({ label, value, onChange, isInvalid, errorMessage, isReadOnly }: DateTimeFieldProps) {
  const { date, time, setDate, setTime } = useDateTimeParts(value, onChange);
  return (
    <div className={styles.field} role="group" aria-label={label}>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      <div className={styles.row}>
        <DatePicker
          className={`${styles.field} ${styles.date}`}
          aria-label={`תאריך, ${label}`}
          granularity="day"
          shouldForceLeadingZeros
          value={date}
          onChange={setDate}
          isInvalid={isInvalid}
          isReadOnly={isReadOnly}
        >
          <Group className={styles.group}>
            <DateInput className={styles.input} dir="ltr">
              {(segment) =>
                segment.type === 'literal' ? (
                  <span aria-hidden="true">/</span>
                ) : (
                  <DateSegment className={styles.segment} segment={segment} />
                )
              }
            </DateInput>
            <Button className={styles.trigger} aria-label="פתיחת לוח שנה">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="4" y="5" width="16" height="15" rx="2" />
                <path d="M4 10h16M9 3v4M15 3v4" />
              </svg>
            </Button>
          </Group>
          <Popover className={styles.popover} placement="bottom end">
            <Dialog className={styles.dialog}>
              <Calendar className={styles.calendar}>
                <header className={styles.calendarHead}>
                  <Button slot="previous" className={styles.navButton} aria-label="החודש הקודם">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </Button>
                  <Heading className={styles.month} />
                  <Button slot="next" className={styles.navButton} aria-label="החודש הבא">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="m15 6-6 6 6 6" />
                    </svg>
                  </Button>
                </header>
                <CalendarGrid className={styles.grid}>
                  {(day) => <CalendarCell className={styles.cell} date={day} />}
                </CalendarGrid>
              </Calendar>
            </Dialog>
          </Popover>
        </DatePicker>
        <div className={`${styles.group} ${styles.time}`} data-invalid={isInvalid || undefined}>
          <TimeField
            aria-label={`שעה, ${label}`}
            granularity="minute"
            hourCycle={24}
            shouldForceLeadingZeros
            value={time}
            onChange={setTime}
            isInvalid={isInvalid}
            isReadOnly={isReadOnly}
          >
            <DateInput className={styles.input} dir="ltr">
              {(segment) => <DateSegment className={styles.segment} segment={segment} />}
            </DateInput>
          </TimeField>
          {!isReadOnly && <TimeListPicker time={time} onChange={setTime} />}
        </div>
      </div>
      {isInvalid && errorMessage && (
        <p className={styles.error} role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
