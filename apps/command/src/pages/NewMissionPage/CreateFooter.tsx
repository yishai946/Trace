import { Button } from '../../components/Button';
import styles from './NewMissionPage.module.css';
import { MESSAGES, errorsSummary, type FormErrors, type NewMissionForm } from './newMissionForm';

interface CreateFooterProps {
  form: NewMissionForm;
  errors: FormErrors;
  /** An admin has not yet picked the commander of the mission. */
  needsCommander: boolean;
  online: boolean;
  failure: string | null;
  creating: boolean;
  onCancel: () => void;
}

/** The foot of the new-mission form: why the mission cannot be created yet, the fields to fix, and the buttons. */
export function CreateFooter({ form, errors, needsCommander, online, failure, creating, onCancel }: CreateFooterProps) {
  const summary = errorsSummary(errors);
  return (
    <div className={styles.footer}>
      {!form.lkp && <p className={styles.meta}>{MESSAGES.lkp}</p>}
      {form.lkp && !form.lkpObservedAt && <p className={styles.meta}>{MESSAGES.lkpObservedAt}</p>}
      {!form.rally && <p className={styles.meta}>{MESSAGES.rally}</p>}
      {needsCommander && <p className={styles.meta}>בחרו מנהל מסע.</p>}
      {!online && <p className={styles.meta}>אין חיבור לשרת. אפשר ליצור מסע כשהחיבור יחזור.</p>}
      {summary && (
        <p className={styles.fieldError} role="alert">
          {summary}
        </p>
      )}
      {failure && (
        <p className={styles.fieldError} role="alert">
          {failure}
        </p>
      )}
      <div className={styles.actions}>
        <Button className={styles.cancel} onPress={onCancel}>
          ביטול
        </Button>
        <Button
          type="submit"
          variant="primary"
          className={styles.grow}
          isDisabled={!form.lkp || !form.lkpObservedAt || !form.rally || needsCommander || !online || creating}
        >
          {creating ? 'יוצר מסע…' : 'צור מסע'}
        </Button>
      </div>
      <p className={styles.caption}>המסע נפתח מיד כפעיל, ונוצר קוד הצטרפות.</p>
    </div>
  );
}
