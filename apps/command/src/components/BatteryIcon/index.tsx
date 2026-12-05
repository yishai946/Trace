import styles from './BatteryIcon.module.css';

const FILL_MAX_WIDTH = 13;

/** A battery outline filled to `level` percent, drawn like the rest of Trace Console's line icons. Color follows the text. */
export function BatteryIcon({ level }: { level: number }) {
  const clamped = Math.min(100, Math.max(0, level));
  const fillWidth = (FILL_MAX_WIDTH * clamped) / 100;
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-level={clamped}
    >
      <rect x="2" y="7" width="17" height="10" rx="2.5" />
      <path d="M22 10.5v3" />
      {fillWidth > 0 ? (
        <rect x="4.5" y="9.5" width={fillWidth} height="5" rx="0.8" fill="currentColor" stroke="none" />
      ) : null}
    </svg>
  );
}
