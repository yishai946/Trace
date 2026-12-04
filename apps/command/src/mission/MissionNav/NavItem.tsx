import { Link } from 'react-aria-components';
import { Tip } from '../../components/Tip';
import styles from './MissionNav.module.css';
import { icons } from './icons';
import type { MissionView } from '.';

interface NavItemProps {
  view: MissionView;
  label: string;
  current: boolean;
  /** A number after the label; null is "not known" and shows "?". Shown only above zero. */
  count: number | null | undefined;
  /** What the number counts, for screen readers. */
  noun: string;
  collapsed: boolean;
  onOpen: () => void;
}

/** One link of the mission navigation: icon, label and the number of what needs attention. */
export function NavItem({ view, label, current, count: raw, noun, collapsed, onOpen }: NavItemProps) {
  const unknown = raw === null;
  const count = raw ?? 0;
  const name = unknown
    ? `${label}, המצב לא ידוע`
    : count > 0
      ? `${label}, ${count} ${noun}`
      : collapsed
        ? label
        : undefined;
  const link = (
    <Link className={styles.item} aria-current={current ? 'page' : undefined} aria-label={name} onPress={onOpen}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {icons[view]}
      </svg>
      <span className={styles.text}>{label}</span>
      {(unknown || count > 0) && (
        <span className={styles.count} data-danger={view === 'sos' || undefined}>
          {unknown ? '?' : count}
        </span>
      )}
    </Link>
  );
  return collapsed ? (
    <Tip label={label} placement="left">
      {link}
    </Tip>
  ) : (
    link
  );
}
