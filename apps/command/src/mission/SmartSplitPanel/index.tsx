import { Button } from '../../components/Button';
import { PanelHead } from '../../components/PanelHead';
import type { useSmartSplit, ZoneLevel } from '../smartSplit';
import { Proposal } from './Proposal';
import { Saved } from './Saved';
import { ZoneChoice } from './ZoneChoice';
import styles from './SmartSplitPanel.module.css';

interface SmartSplitPanelProps {
  split: ReturnType<typeof useSmartSplit>;
  busy: boolean;
  /** No connection: saving waits for it (UC-C01). */
  offline: boolean;
  error: string | null;
  /** How many areas this split saved so far, and the way to take them back. */
  saved: number;
  onUndo: () => void;
  onSave: () => void;
  /** The zone of the probability map the split works in, and how to change it. */
  level: ZoneLevel;
  onLevel: (level: ZoneLevel) => void;
  /** Divides by the probability instead: one area from its rings (UC-C25). */
  onRecommended: () => void;
}

/** The smart split of the search into areas: the proposal to review, then save or close (decision 134). */
export function SmartSplitPanel({
  split,
  busy,
  offline,
  error,
  saved,
  onUndo,
  onSave,
  level,
  onLevel,
  onRecommended,
}: SmartSplitPanelProps) {
  const { open, kept } = split;
  if (!open) return null;
  const done = saved > 0 && kept.length === 0 && !split.loading;
  return (
    <section className={styles.panel} aria-label="חלוקה חכמה לאזורי חיפוש">
      <PanelHead
        title="חלוקה חכמה"
        actions={!done && <ZoneChoice level={level} onLevel={onLevel} />}
        onClose={split.close}
        closeDisabled={busy}
      />
      {offline && <p className={styles.status}>אין חיבור לאינטרנט. אפשר לשמור כשהחיבור יחזור.</p>}
      {error && (
        <p role="alert" className={`${styles.status} ${styles.error}`}>
          {error}
        </p>
      )}
      {done ? (
        <div className={styles.done}>
          <Saved count={saved} busy={busy} onUndo={onUndo} onClose={split.close} />
          <Button variant="secondary" size="sm" isDisabled={busy} onPress={onRecommended}>
            לפי הסתברות
          </Button>
        </div>
      ) : (
        <Proposal
          split={split}
          level={level}
          onLevel={onLevel}
          onRecommended={onRecommended}
          busy={busy}
          offline={offline}
          onSave={onSave}
        />
      )}
    </section>
  );
}
