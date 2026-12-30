import styles from './MissionDetailsPage.module.css';
import { PHOTO_SAVE_FAILED, saveErrorMessage } from './missionDetailsForm';

interface DetailsNoticesProps {
  readOnly: boolean;
  online: boolean;
  saveError: Error | null;
  photoFailed: boolean;
  saved: boolean;
}

/** With the head (under the whole row in a short window), in view whatever is scrolled: offline, a failed save or photo, or that it saved. */
export function DetailsNotices({ readOnly, online, saveError, photoFailed, saved }: DetailsNoticesProps) {
  const notices = [
    !readOnly && !online && (
      <p key="offline" className={styles.notice}>
        אין חיבור לשרת. אפשר לשמור כשהחיבור יחזור.
      </p>
    ),
    saveError && (
      <p key="error" className={styles.error} role="alert">
        {saveErrorMessage(saveError)}
      </p>
    ),
    photoFailed && (
      <p key="photo" className={styles.error} role="alert">
        {PHOTO_SAVE_FAILED}
      </p>
    ),
    saved && (
      <p key="saved" className={styles.notice} role="status">
        השינויים נשמרו.
      </p>
    ),
  ].filter(Boolean);
  return notices.length > 0 ? <div className={styles.notices}>{notices}</div> : null;
}
