import { Button } from '../../components/Button';
import { SPLIT_HOURS, SPLIT_LEVELS, SPLIT_TEAMS, type useSmartSplit } from '../smartSplit';
import { Proposal } from './Proposal';
import { ChoiceGroup } from './ChoiceGroup';
import styles from './SmartSplitPanel.module.css';

interface SmartSplitPanelProps {
  split: ReturnType<typeof useSmartSplit>;
  busy: boolean;
  /** No connection: saving waits for it (UC-C01). */
  offline: boolean;
  error: string | null;
  onSave: () => void;
}

/** The smart split of the search into areas: the choices, the proposal to review, then save or close (decision 134). */
export function SmartSplitPanel({ split, busy, offline, error, onSave }: SmartSplitPanelProps) {
  const { params, kept } = split;
  if (!params) return null;
  return (
    <section className={styles.panel} aria-label="חלוקה חכמה לאזורי חיפוש">
      <h2 className={styles.title}>חלוקה חכמה לאזורי חיפוש</h2>
      <ChoiceGroup
        label="כמה מההסתברות לכלול"
        value={params.level}
        choices={SPLIT_LEVELS.map((l) => ({ value: l, text: `${Math.round(l * 100)}%` }))}
        disabled={busy}
        onChange={(level) => level !== null && split.change({ level })}
      />
      <ChoiceGroup
        label="זמן חיפוש לאזור"
        value={params.hours}
        choices={SPLIT_HOURS.map((h) => ({ value: h, text: `${h} ש׳` }))}
        disabled={busy}
        onChange={(hours) => hours !== null && split.change({ hours })}
      />
      <ChoiceGroup
        label="צוותים"
        value={params.teams}
        choices={[{ value: null, text: 'לא הוגדר' }, ...SPLIT_TEAMS.map((t) => ({ value: t, text: String(t) }))]}
        disabled={busy}
        onChange={(teams) => split.change({ teams })}
      />
      <Proposal split={split} />
      {offline && <p className={styles.note}>אין חיבור לאינטרנט. אפשר לשמור כשהחיבור יחזור.</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" isDisabled={busy} onPress={split.close}>
          ביטול
        </Button>
        <Button variant="primary" isDisabled={kept.length === 0 || busy || offline} onPress={onSave}>
          {kept.length > 1 ? `שמור ${kept.length} אזורים` : 'שמור אזור'}
        </Button>
      </div>
    </section>
  );
}
