import { lpbCategory } from '@trace/domain';
import type { ProfileQuestionnaire } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../../../components/Button';
import { TextField } from '../../../../components/TextField';
import type { ProfileFormFields } from '../../../../mission/missingPersonForm';
import { ManualCategory } from './ManualCategory';
import type { useProfileRun } from './useProfileRun';
import styles from './ProfileCard.module.css';

/** The questionnaire stops at this many questions (UC-C22). */
const MAX_QUESTIONS = 6;

type Run = ReturnType<typeof useProfileRun>;

/** How sure the best category is so far, in percent; nothing while there is no category. */
const confidence = (state: ProfileQuestionnaire) => Math.round((state.categories[0]?.probability ?? 0) * 100);

interface AskingProps {
  run: Run;
  category: string;
  onChange: (changes: Partial<ProfileFormFields>) => void;
}

/** One question, with its answers, the best category so far as a meter, and a way back or to stop with what there is. */
export function Asking({ run, category, onChange }: AskingProps) {
  const { state, pending, answered } = run;
  const [text, setText] = useState('');
  const next = state?.next;
  if (!state || !next) return null;
  const best = state.categories[0];
  return (
    <>
      <div className={styles.progress}>
        <span>
          שאלה {answered + 1} מתוך עד {MAX_QUESTIONS}
        </span>
        <div className={styles.meter} role="img" aria-label={`ודאות ${confidence(state)}%`}>
          <div className={styles.meterFill} style={{ inlineSize: `${confidence(state)}%` }} />
        </div>
        <span>{best ? `${lpbCategory(best.value)?.nameHe ?? best.value} ${confidence(state)}%` : 'ודאות —'}</span>
      </div>
      <p className={styles.question} role="status">
        {next.text}
      </p>
      {next.kind === 'text' ? (
        <div className={styles.row}>
          <TextField label="יעד" value={text} onChange={setText} maxLength={200} />
          <Button
            variant="primary"
            isDisabled={pending}
            onPress={() => {
              run.answer({ questionId: next.id, text: text.trim() || null });
              setText('');
            }}
          >
            {text.trim() ? 'הבא' : 'דלג'}
          </Button>
        </div>
      ) : (
        <div className={styles.options} role="group" aria-label={next.text}>
          {next.options.map((option) => (
            <Button
              key={option.id}
              className={styles.option}
              isDisabled={pending}
              onPress={() => run.answer({ questionId: next.id, optionId: option.id })}
            >
              {option.label}
            </Button>
          ))}
          <Button
            className={styles.option}
            isDisabled={pending}
            onPress={() => run.answer({ questionId: next.id, optionId: null })}
          >
            לא יודע
          </Button>
        </div>
      )}
      <div className={styles.row}>
        <Button size="sm" isDisabled={pending} onPress={run.previous}>
          {answered === 0 ? 'ביטול' : 'הקודמת'}
        </Button>
        <Button size="sm" isDisabled={pending || answered === 0} onPress={run.finishNow}>
          סיום עכשיו
        </Button>
      </div>
      {run.failure !== null && (
        // An answer can be sent again; a category chosen here ends the questionnaire instead.
        <ManualCategory
          value={category}
          onChange={(lpbCategory) => {
            onChange({ lpbCategory });
            if (lpbCategory) run.reset();
          }}
        />
      )}
    </>
  );
}
