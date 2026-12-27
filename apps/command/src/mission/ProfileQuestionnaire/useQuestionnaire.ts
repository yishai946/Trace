import { MAX_SUGGESTION_TEXT_LENGTH, type QuestionnaireAnswer } from '@trace/domain';
import type { ProfileQuestionnaire } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { useProfileQuestionnaire } from '../missionQueries';

export const QUESTIONNAIRE_UNAVAILABLE = 'שירות השאלון לא זמין כרגע. אפשר לבחור את הקטגוריה ידנית.';
export const QUESTIONNAIRE_REFUSED = 'לא ניתן להפעיל את השאלון עכשיו. אפשר למלא את הפרופיל ידנית.';
export const QUESTIONNAIRE_OFFLINE = 'אין חיבור לשרת. אפשר למלא את הפרופיל ידנית.';

export type QuestionnairePhase = 'idle' | 'asking' | 'review';

function failureText(error: unknown): string | null {
  if (!error) return null;
  if (!(error instanceof ApiRequestError)) return QUESTIONNAIRE_UNAVAILABLE;
  if (error.code === 'NETWORK_ERROR') return QUESTIONNAIRE_OFFLINE;
  return error.code === 'SERVICE_UNAVAILABLE' ? QUESTIONNAIRE_UNAVAILABLE : QUESTIONNAIRE_REFUSED;
}

/**
 * Running the questionnaire (UC-C22): the answers given, the server's last state and which part to show. The server
 * keeps nothing, so every step carries all the answers. The result is shown for review once the questions end or the
 * commander stops; only when the commander approves it is the run recorded on the Timeline (`confirm`, which fails visibly).
 */
export function useQuestionnaire(missionId: string, caseText: string) {
  const step = useProfileQuestionnaire(missionId);
  const [answers, setAnswers] = useState<QuestionnaireAnswer[]>([]);
  const [state, setState] = useState<ProfileQuestionnaire | null>(null);
  const [phase, setPhase] = useState<QuestionnairePhase>('idle');
  // An empty string is an intentionally blank description: null would make the server read the saved one.
  const text = caseText.slice(0, MAX_SUGGESTION_TEXT_LENGTH);

  const run = (next: QuestionnaireAnswer[]) => {
    step.mutate(
      { answers: next, text, finish: false },
      {
        onSuccess: (result) => {
          setAnswers(next);
          setState(result);
          setPhase(result.next === null ? 'review' : 'asking');
        },
      },
    );
  };

  return {
    phase,
    state,
    pending: step.isPending,
    failure: failureText(step.error),
    start: () => run([]),
    answer: (answer: QuestionnaireAnswer) => run([...answers, answer]),
    /** Stops asking and shows what there is. */
    finishNow: () => setPhase('review'),
    /** The commander approved the result: the server records on the Timeline that the questionnaire was run. */
    confirm: () => step.mutateAsync({ answers, text, finish: true }),
    close: () => {
      step.reset();
      setAnswers([]);
      setState(null);
      setPhase('idle');
    },
  };
}
