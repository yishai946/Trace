import styles from './PhotoPicker.module.css';

/** An arrow rising out of a tray: the empty photo square asks for a file. */
export function UploadIcon() {
  return (
    <svg
      className={styles.uploadIcon}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M12 16V5m0 0-4 4m4-4 4 4M5 15v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
    </svg>
  );
}
