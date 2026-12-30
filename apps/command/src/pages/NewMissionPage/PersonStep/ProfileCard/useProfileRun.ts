import type { QuestionnaireAnswer } from '@trace/domain';
import type { ProfileQuestionnaire } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../../../api';
import { useAdminQuestionnaireStep } from '../../../../admin/profileQueries';
import { QUESTIONNAIRE_OFFLINE } from '../../../../mission/ProfileQuestionnaire/useQuestionnaire';

export const QUESTIONNAIRE_DOWN = 'הסיווג האוטומטי לא זמין. בחרו ידנית או השאירו למנהל המסע.';

interface Turn {
  answers: QuestionnaireAnswer[];
  state: ProfileQuestionnaire;
}

export type RunPhase = 'idle' | 'asking' | 'review';

function failureOf(error: unknown): string | null {
  if (!error) return null;
  return error instanceof ApiRequestError && error.code === 'NETWORK_ERROR'
    ? QUESTIONNAIRE_OFFLINE
    : QUESTIONNAIRE_DOWN;
}

/**
 * The questionnaire before the mission exists (UC-C02): the turns so far, so "the previous question" goes back one. The
 * server keeps nothing and gets the age and all the answers on every step. Nothing is saved until the mission is created.
 */
export function useProfileRun(age: number | null) {
  const step = useAdminQuestionnaireStep();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [stopped, setStopped] = useState(false);
  const last = turns.at(-1) ?? null;

  const run = (answers: QuestionnaireAnswer[]) =>
    step.mutate({ answers, age }, { onSuccess: (state) => setTurns((current) => [...current, { answers, state }]) });

  const phase: RunPhase = !last ? 'idle' : stopped || last.state.next === null ? 'review' : 'asking';
  return {
    phase,
    state: last?.state ?? null,
    answered: last?.answers.length ?? 0,
    pending: step.isPending,
    failure: failureOf(step.error),
    start: () => run([]),
    answer: (answer: QuestionnaireAnswer) => run([...(last?.answers ?? []), answer]),
    previous: () => {
      setStopped(false);
      setTurns((current) => current.slice(0, -1));
    },
    finishNow: () => setStopped(true),
    reset: () => {
      step.reset();
      setStopped(false);
      setTurns([]);
    },
  };
}

export type ProfileRun = ReturnType<typeof useProfileRun>;
