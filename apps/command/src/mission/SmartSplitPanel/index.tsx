import { Button } from '../../components/Button';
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
}: SmartSplitPanelProps) {
  const { open, kept } = split;
  if (!open) return null;
  const done = saved > 0 && kept.length === 0 && !split.loading;
  return (
    <section className={styles.panel} aria-label="חלוקה חכמה לאזורי חיפוש">
      <h2 className={styles.title}>חלוקה חכמה לאזורי חיפוש</h2>
      {!done && <ZoneChoice level={level} onLevel={onLevel} />}
      {done ? (
        <Saved count={saved} busy={busy} onUndo={onUndo} onClose={split.close} />
      ) : (
        <Proposal split={split} level={level} onLevel={onLevel} />
      )}
      {offline && <p className={styles.note}>אין חיבור לאינטרנט. אפשר לשמור כשהחיבור יחזור.</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {!done && (
        <div className={styles.actions}>
          <Button variant="secondary" isDisabled={busy} onPress={split.close}>
            ביטול
          </Button>
          <Button variant="primary" isDisabled={kept.length === 0 || busy || offline} onPress={onSave}>
            {kept.length > 1 ? `שמור ${kept.length} אזורים` : 'שמור אזור'}
          </Button>
        </div>
      )}
    </section>
  );
}
