import { Button } from '../../components/Button';
import { CheckIcon, InfoIcon } from '../../components/icons';
import styles from './NewMissionPage.module.css';
import type { StepNumber } from './useNewMissionForm';

interface PanelFooterProps {
  step: StepNumber;
  /** What stops the mission from opening, by name. */
  missing: readonly string[];
  /** What the first step still needs: the part of `missing` that is not the commander. */
  locationMissing: readonly string[];
  /** Whether the second step has anything filled: with nothing, its button skips it. */
  hasDetails: boolean;
  online: boolean;
  creating: boolean;
  failure: string | null;
  onBack: () => void;
  onNext: () => void;
  onCreate: () => void;
}

const nextLabel = (step: StepNumber, hasDetails: boolean) => {
  if (step === 1) return 'הבא: הנעדר';
  return hasDetails ? 'הבא: שיבוץ ופתיחה' : 'דלג לשיבוץ ופתיחה';
};

function statusLine(step: StepNumber, blocking: readonly string[], online: boolean) {
  if (!online) return 'אין חיבור לשרת. אפשר ליצור מסע כשהחיבור יחזור.';
  if (blocking.length > 0) return `${step === 2 ? 'לפני פתיחה עוד יידרש' : 'חסר'}: ${blocking.join(', ')}`;
  return step === 3 ? 'הכול מוכן לפתיחה' : 'אפשר להמשיך';
}

/** The foot of the panel: what is still missing, by name, right above the button that goes on (the next step, or opening the mission). */
export function PanelFooter({
  step,
  missing,
  locationMissing,
  hasDetails,
  online,
  creating,
  failure,
  onBack,
  onNext,
  onCreate,
}: PanelFooterProps) {
  const blocking = step === 1 ? locationMissing : missing;
  const line = statusLine(step, blocking, online);
  const ok = online && blocking.length === 0;
  return (
    <div className={styles.foot}>
      {failure && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
      <p className={styles.missing} data-ok={ok || undefined} data-warn={!ok || undefined} role="status">
        {ok ? <CheckIcon /> : <InfoIcon />}
        {line}
      </p>
      <div className={styles.footRow}>
        {step > 1 && (
          <Button size="lg" onPress={onBack}>
            חזרה
          </Button>
        )}
        {step < 3 ? (
          <Button
            size="lg"
            variant="primary"
            className={styles.grow}
            isDisabled={step === 1 && locationMissing.length > 0}
            onPress={onNext}
          >
            {nextLabel(step, hasDetails)}
          </Button>
        ) : (
          <Button
            size="lg"
            variant="primary"
            className={styles.grow}
            isDisabled={missing.length > 0 || !online || creating}
            onPress={onCreate}
          >
            {creating ? 'יוצר מסע…' : 'צור מסע ופתח'}
          </Button>
        )}
      </div>
    </div>
  );
}
