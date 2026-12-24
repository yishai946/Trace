import type { StopMissionBody } from '@trace/schemas';
import type { ComponentProps } from 'react';
import { EndDialog } from './EndDialog';
import { EndLocatedForm } from './EndLocatedForm';
import { StopMissionForm } from './StopMissionForm';
import styles from './MissionControlPanel.module.css';

type EndActionsProps = Omit<ComponentProps<typeof EndLocatedForm>, 'mapless' | 'onBack'> & {
  onStop: (body: StopMissionBody) => void;
};

/**
 * How the mission ends, in the mission details (the approved proposal): "הנעדר אותר" and "הפסק חיפוש" side by side
 * under their question, apart from pausing, each confirmed in a dialog that also asks what the end needs.
 */
export function EndActions({ onStop, ...form }: EndActionsProps) {
  const disabled = form.busy || form.offline;
  return (
    <div className={styles.ending} role="group" aria-label="סיום המסע">
      <p className={styles.label}>
        איך המסע מסתיים? <span className={styles.labelNote}>· יידרש אישור</span>
      </p>
      <div className={styles.endButtons}>
        <EndDialog label="הנעדר אותר…" question="לסמן שהנעדר אותר?" isDisabled={disabled}>
          {(close) => <EndLocatedForm {...form} mapless onBack={close} />}
        </EndDialog>
        <EndDialog label="הפסק חיפוש…" question="להפסיק את החיפוש?" danger isDisabled={disabled}>
          {(close) => (
            <StopMissionForm
              busy={form.busy}
              error={form.error}
              offline={form.offline}
              inField={form.inField}
              onStop={onStop}
              onEdit={form.onEdit}
              onBack={close}
            />
          )}
        </EndDialog>
      </div>
      {form.offline && <p className={styles.notice}>אין חיבור לשרת. אפשר לסיים את המסע כשהחיבור יחזור.</p>}
      {form.error && (
        <p className={styles.error} role="alert">
          {form.error}
        </p>
      )}
    </div>
  );
}
