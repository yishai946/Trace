import type { ProfileFormFields } from '../missingPersonForm';
import { Question } from './Question';
import { Review } from './Review';
import styles from './ProfileQuestionnaire.module.css';
import type { useQuestionnaire } from './useQuestionnaire';

export { NOT_IN_MAP_NOTE, REVIEW_NOTE } from './Review';
export { useQuestionnaire } from './useQuestionnaire';

interface ProfileQuestionnairePanelProps {
  run: ReturnType<typeof useQuestionnaire>;
  /** Puts the approved values in the form; nothing is saved until the commander saves. */
  onAdopt: (changes: Partial<ProfileFormFields>) => void;
  /** The form as it is now: the result starts from what the profile already holds. */
  current: ProfileFormFields;
}

/**
 * The profile questionnaire (UC-C22): one question at a time, then the profile it came to, for the commander to
 * correct and approve. Hidden until it is started.
 */
export function ProfileQuestionnairePanel({ run, onAdopt, current }: ProfileQuestionnairePanelProps) {
  const { phase, state } = run;
  if (phase === 'idle' || !state) return null;
  return (
    <section className={styles.panel} role="group" aria-label="שאלון פרופיל">
      <h3 className={styles.title}>שאלון פרופיל</h3>
      {phase === 'asking' ? (
        <Question state={state} pending={run.pending} onAnswer={run.answer} onFinish={run.finishNow} />
      ) : (
        <Review
          state={state}
          current={current}
          onCancel={run.close}
          onApprove={(changes) => {
            onAdopt(changes);
            // A failed record keeps the panel open, with the error shown above it, so it can be tried again.
            run.confirm().then(run.close, () => undefined);
          }}
        />
      )}
    </section>
  );
}
