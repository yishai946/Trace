import type { ReactNode } from 'react';
import { Button } from '../Button';
import { useDrawerFocus } from './useDrawerFocus';
import styles from './FilterDrawer.module.css';

interface FilterDrawerProps {
  label: string;
  open: boolean;
  /** Whether "נקה" has anything to clear. */
  canClear: boolean;
  onClear: () => void;
  onClose: () => void;
  /** The filters themselves. */
  children: ReactNode;
}

/** The sidebar of filters beside a list: it slides open inside the panel, and each filter applies as it changes. */
export function FilterDrawer({ label, open, canClear, onClear, onClose, children }: FilterDrawerProps) {
  const drawer = useDrawerFocus(open);
  return (
    <aside
      className={styles.drawer}
      data-open={open || undefined}
      aria-label={label}
      inert={!open}
      {...drawer}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) onClose();
      }}
    >
      <div className={styles.filters}>
        <div className={styles.head}>
          <h2 className={styles.title}>סינון</h2>
          <Button size="sm" isDisabled={!canClear} onPress={onClear}>
            נקה
          </Button>
          <Button variant="icon" aria-label="סגור סינון" onPress={onClose}>
            ×
          </Button>
        </div>
        {children}
      </div>
    </aside>
  );
}
