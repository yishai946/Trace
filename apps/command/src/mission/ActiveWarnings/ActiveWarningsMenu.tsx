import { Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { Button } from '../../components/Button';
import { Tip } from '../../components/Tip';
import type { SafetyWarning } from '../safetyWarnings';
import styles from './ActiveWarnings.module.css';
import { WarningList } from './WarningList';

/**
 * The closed warnings that still hold, as a button of the app bar: a warning sign with the count, opening the list
 * under it. The same list as `ActiveWarnings`, for the desktop, where the bar is its fixed place.
 */
export function ActiveWarningsMenu({
  warnings,
  onOpen,
}: {
  warnings: SafetyWarning[];
  onOpen: (participantId: string) => void;
}) {
  if (warnings.length === 0) return null;
  const label = `אזהרות פעילות · ${warnings.length}`;
  return (
    <DialogTrigger>
      <Tip label={label} placement="bottom">
        <Button variant="icon" aria-label={label} className={styles.menuButton}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 4 3 20h18L12 4zM12 10v4M12 17h.01" />
          </svg>
          <span className={styles.count} aria-hidden="true">
            {warnings.length}
          </span>
        </Button>
      </Tip>
      <Popover className={styles.popover} placement="bottom start">
        <Dialog aria-label="אזהרות פעילות" className={styles.dialog}>
          {({ close }) => (
            <WarningList
              warnings={warnings}
              onOpen={(id) => {
                onOpen(id);
                close();
              }}
            />
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
