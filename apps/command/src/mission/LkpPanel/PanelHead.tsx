import { Button } from '../../components/Button';
import { BackIcon, CloseIcon } from '../../components/icons';
import styles from './LkpPanel.module.css';

interface PanelHeadProps {
  title: string;
  subtitle: string;
  /** A step inside the panel goes back here; without it the head has no back button. */
  onBack?: () => void;
  onClose: () => void;
}

/** The panel's head: an optional back button, the title with its subtitle, and the close button. */
export function PanelHead({ title, subtitle, onBack, onClose }: PanelHeadProps) {
  return (
    <div className={`${styles.section} ${styles.head}`}>
      {onBack && (
        <Button variant="icon" aria-label="חזרה" onPress={onBack}>
          <BackIcon />
        </Button>
      )}
      <div className={styles.titles}>
        <div className={styles.name}>{title}</div>
        <div className={styles.sub}>{subtitle}</div>
      </div>
      <Button variant="icon" aria-label="סגור" onPress={onClose}>
        <CloseIcon />
      </Button>
    </div>
  );
}
