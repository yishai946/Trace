import type { CalendarDate } from '@internationalized/date';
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
  Label,
  Popover,
} from 'react-aria-components';
import styles from './DateTimeField.module.css';
import { PartialReport } from './PartialReport';

interface DatePartProps {
  /** The accessible name; shown above the field when `visibleLabel` is set. */
  label: string;
  visibleLabel?: boolean;
  className?: string;
  value: CalendarDate | null;
  onChange: (value: CalendarDate | null) => void;
  /** Whether the date shown is only partly filled. */
  onPartial: (partial: boolean) => void;
  isInvalid?: boolean;
  isReadOnly?: boolean;
  /** The id of the field's error message, so a screen reader reads it with the input. */
  describedBy?: string;
}

/** The date of a DateTimeField: React Aria DatePicker with a calendar, read left to right as day/month/year. */
export function DatePart({
  label,
  visibleLabel,
  className,
  value,
  onChange,
  onPartial,
  isInvalid,
  isReadOnly,
  describedBy,
}: DatePartProps) {
  return (
    <DatePicker
      aria-describedby={describedBy}
      className={[styles.field, className].filter(Boolean).join(' ')}
      aria-label={visibleLabel ? undefined : label}
      granularity="day"
      shouldForceLeadingZeros
      value={value}
      onChange={onChange}
      isInvalid={isInvalid}
      isReadOnly={isReadOnly}
    >
      {visibleLabel && <Label className={styles.label}>{label}</Label>}
      <Group className={styles.group}>
        <DateInput className={styles.input} dir="ltr">
          {(segment) =>
            segment.type === 'literal' ? (
              <span aria-hidden="true">/</span>
            ) : (
              <>
                {segment.type === 'day' && <PartialReport onPartial={onPartial} />}
                <DateSegment className={styles.segment} segment={segment} />
              </>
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
  );
}
