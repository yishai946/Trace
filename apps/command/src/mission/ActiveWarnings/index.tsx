import { useState } from 'react';
import { Button } from '../../components/Button';
import type { SafetyWarning } from '../safetyWarnings';
import styles from './ActiveWarnings.module.css';
import { WarningList } from './WarningList';

export interface ActiveWarningsProps {
  /** The warnings the commander closed whose condition still holds. */
  warnings: SafetyWarning[];
  onOpen: (participantId: string) => void;
  compact?: boolean;
}

/**
 * The fixed place of the closed warnings (UC-S04): a count under the banner that opens the list, so a warning that was
 * closed is still found until its condition is over. Closing it does not make it pop up again for the same event.
 */
export function ActiveWarnings({ warnings, onOpen, compact }: ActiveWarningsProps) {
  const [expanded, setExpanded] = useState(false);
  if (warnings.length === 0) return null;
  return (
    <section className={styles.panel} data-compact={compact || undefined} aria-label="אזהרות פעילות">
      <Button size="sm" aria-expanded={expanded} onPress={() => setExpanded((open) => !open)}>
        {`אזהרות פעילות · ${warnings.length}`}
      </Button>
      {expanded && <WarningList warnings={warnings} onOpen={onOpen} />}
    </section>
  );
}
