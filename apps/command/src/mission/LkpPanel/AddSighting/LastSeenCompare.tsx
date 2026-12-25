import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../../components/Button';
import type { LkpSide } from './Side';
import { Side } from './Side';
import styles from './AddSighting.module.css';

interface LastSeenCompareProps {
  /** Where the last-seen point is now; null when the mission has none. */
  current: LkpSide | null;
  /** The sighting about to be saved. */
  next: LkpSide;
  busy: boolean;
  /** Why the last save failed, if it did: the form behind the comparison is covered. */
  error: string | null;
  /** Save and make the sighting the last-seen point. */
  onAccept: () => void;
  /** Save it as a sighting only; missing for a sighting that is already saved. */
  onKeep?: () => void;
  onBack: () => void;
}

/**
 * Shown on save when the sighting is newer than the last-seen point: the old point and the new one side by side, with
 * their time and place, so the commander decides with both in front of them (UC-C04 step 3).
 */
export function LastSeenCompare({ current, next, busy, error, onAccept, onKeep, onBack }: LastSeenCompareProps) {
  return (
    <ModalOverlay className={styles.overlay} isOpen onOpenChange={(open) => !open && onBack()} isDismissable>
      <Modal className={styles.modal}>
        <Dialog className={styles.dialog} aria-label="הפיכה לנראה לאחרונה">
          <div className={styles.head}>
            <Heading slot="title" className={styles.title}>
              להפוך את התצפית לנראה לאחרונה?
            </Heading>
          </div>
          <div className={styles.body}>
            <p className={styles.hint}>התצפית מאוחרת מהנקודה האחרונה שנראה. כך תשתנה הנקודה:</p>
            <div className={styles.compare}>
              <Side title="נראה לאחרונה כעת" side={current} tone="current" />
              <Side title="התצפית החדשה" side={next} tone="new" />
            </div>
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
          </div>
          <div className={`${styles.foot} ${styles.stack}`}>
            <Button variant="primary" isDisabled={busy} onPress={onAccept}>
              הפוך לנראה לאחרונה
            </Button>
            {onKeep && (
              <Button isDisabled={busy} onPress={onKeep}>
                שמור כתצפית בלבד
              </Button>
            )}
            <Button isDisabled={busy} onPress={onBack}>
              חזרה
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
