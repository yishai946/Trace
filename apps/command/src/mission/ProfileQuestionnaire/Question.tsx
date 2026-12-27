import type { ProfileQuestionnaire } from '@trace/schemas';
import { useState } from 'react';
import { lpbCategory, type QuestionnaireAnswer } from '@trace/domain';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import styles from './ProfileQuestionnaire.module.css';

interface QuestionProps {
  state: ProfileQuestionnaire;
  pending: boolean;
  onAnswer: (answer: QuestionnaireAnswer) => void;
  onFinish: () => void;
}

/** Below this the best guess is noise, so it is not shown while asking. */
const SHOW_BEST_FROM = 0.25;

const percent = (probability: number) => `${Math.round(probability * 100)}%`;

/** One question with its quick answers, the best category so far, and a way to stop with what there is. */
export function Question({ state, pending, onAnswer, onFinish }: QuestionProps) {
  const [text, setText] = useState('');
  const { next, categories } = state;
  if (!next) return null;
  const best = categories[0] && categories[0].probability >= SHOW_BEST_FROM ? categories[0] : undefined;
  return (
    <div className={styles.step}>
      <p className={styles.question}>{next.text}</p>
      {next.kind === 'text' ? (
        <div className={styles.answers}>
          <TextField label="יעד" value={text} onChange={setText} maxLength={200} />
          <Button
            size="sm"
            variant="primary"
            isDisabled={pending}
            onPress={() => onAnswer({ questionId: next.id, text: text.trim() || null })}
          >
            {text.trim() ? 'הבא' : 'דלג'}
          </Button>
        </div>
      ) : (
        <div className={styles.answers}>
          {next.options.map((option) => (
            <Button
              key={option.id}
              size="sm"
              isDisabled={pending}
              onPress={() => onAnswer({ questionId: next.id, optionId: option.id })}
            >
              {option.label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            isDisabled={pending}
            onPress={() => onAnswer({ questionId: next.id, optionId: null })}
          >
            לא יודע
          </Button>
        </div>
      )}
      <div className={styles.foot}>
        <span className={styles.note} role="status">
          {best
            ? `כרגע: ${lpbCategory(best.value)?.nameHe ?? best.value} (${percent(best.probability)})`
            : 'עוד אין מספיק מידע לקטגוריה'}
        </span>
        <Button size="sm" isDisabled={pending} onPress={onFinish}>
          סיים עכשיו
        </Button>
      </div>
    </div>
  );
}
