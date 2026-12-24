import styles from './SearchersPage.module.css';
import { BatteryIcon, type BatteryIconTone } from '../../components/BatteryIcon';

interface BatteryReadingProps {
  level: number | undefined;
  tone: BatteryIconTone;
  /** The level needs the commander's attention now. */
  warn?: boolean;
}

/** The battery column of a device cell: the icon over the level, or a dash before the phone reported one. */
export function BatteryReading({ level, tone, warn }: BatteryReadingProps) {
  return (
    <span className={styles.battery}>
      {level === undefined ? null : <BatteryIcon level={level} tone={tone} />}
      <span className={warn ? [styles.num, styles.warning].join(' ') : styles.num}>
        {level === undefined ? '—' : `${level}%`}
      </span>
    </span>
  );
}
