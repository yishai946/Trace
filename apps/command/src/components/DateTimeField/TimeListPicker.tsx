import { Time } from '@internationalized/date';
import { Button, Dialog, DialogTrigger, ListBox, ListBoxItem, Popover, type Key } from 'react-aria-components';
import styles from './DateTimeField.module.css';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const pad = (n: number) => String(n).padStart(2, '0');

interface TimeListPickerProps {
  time: Time | null;
  onChange: (time: Time) => void;
}

/** A clock button that opens two lists, hours and minutes, to pick the time without typing (touch friendly). */
export function TimeListPicker({ time, onChange }: TimeListPickerProps) {
  const hour = time?.hour ?? 0;
  const minute = time?.minute ?? 0;
  const column = (label: string, values: number[], selected: number | null, pick: (n: number) => void) => (
    <ListBox
      className={styles.timeList}
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={selected === null ? [] : [selected]}
      onSelectionChange={(keys) => {
        const [key]: Key[] = [...keys];
        if (key !== undefined) pick(Number(key));
      }}
    >
      {values.map((n) => (
        <ListBoxItem key={n} id={n} textValue={pad(n)} className={styles.timeOption}>
          {pad(n)}
        </ListBoxItem>
      ))}
    </ListBox>
  );
  return (
    <DialogTrigger>
      <Button className={styles.trigger} aria-label="בחירת שעה">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l3 2" />
        </svg>
      </Button>
      <Popover className={styles.popover} placement="bottom end">
        <Dialog className={styles.dialog} aria-label="בחירת שעה">
          <div className={styles.timeLists} dir="ltr">
            {column('שעות', HOURS, time?.hour ?? null, (h) => onChange(new Time(h, minute)))}
            {column('דקות', MINUTES, time?.minute ?? null, (m) => onChange(new Time(hour, m)))}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
