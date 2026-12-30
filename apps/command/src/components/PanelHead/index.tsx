import type { ReactNode } from 'react';
import { Button } from '../Button';
import { BackIcon, CloseIcon } from '../icons';
import styles from './PanelHead.module.css';

interface PanelHeadProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** A symbol before the title: the polygon's mark, a callsign. */
  lead?: ReactNode;
  /** The panel's actions, before the close button. Something that takes a whole row wraps under the title. */
  actions?: ReactNode;
  /** A step inside the panel goes back here; without it the head has no back button. */
  onBack?: () => void;
  onClose: () => void;
  closeLabel?: string;
  /** Closing waits, for example while a save runs. */
  closeDisabled?: boolean;
}

/** A map panel's head: the title and its actions, with the close button in the far top corner. */
export function PanelHead({
  title,
  subtitle,
  lead,
  actions,
  onBack,
  onClose,
  closeLabel = 'סגור',
  ...rest
}: PanelHeadProps) {
  return (
    <div className={styles.head}>
      {onBack && (
        <Button variant="icon" aria-label="חזרה" onPress={onBack}>
          <BackIcon />
        </Button>
      )}
      {lead}
      <div className={styles.titles}>
        <h2 className={styles.title}>{title}</h2>
        {subtitle && <div className={styles.sub}>{subtitle}</div>}
      </div>
      {actions}
      <Button
        variant="icon"
        className={styles.close}
        aria-label={closeLabel}
        isDisabled={rest.closeDisabled}
        onPress={onClose}
      >
        <CloseIcon />
      </Button>
    </div>
  );
}
