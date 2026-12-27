import {
  ageAnswer,
  answersAsText,
  canEditMissionDetails,
  categoriesFromAnswers,
  factsOf,
  hasEnoughText,
  hasLpbCategory,
  questionById,
  questionnaireState,
  redactContacts,
  redactName,
  type CategoryProbability,
  type QuestionnaireAnswer,
} from '@trace/domain';
import type { AdminProfileQuestionnaireBody, ProfileQuestionnaire, ProfileQuestionnaireBody } from '@trace/schemas';
import type { z } from 'zod';
import type { Actor } from '../../auth/auth.plugin';
import { AppError, missionEnded } from '../../errors';
import { logAndReport } from '../../monitoring';
import { getMission } from '../missions/missions.read';
import type { ServiceDeps } from '../serviceDeps';
import { recordSuggestion } from './profileQuestionnaire.record';
import { ClassifierError } from './classifier';

const unavailable = (message: string) => new AppError(503, 'SERVICE_UNAVAILABLE', message);
const invalid = (message: string) => new AppError(400, 'VALIDATION_ERROR', message);

/** Only categories of the book with a usable probability, summing to 1; nothing usable is no judgement. */
export function checkedProbabilities(raw: Record<string, number>): CategoryProbability[] {
  const known = Object.entries(raw).filter(([id, p]) => hasLpbCategory(id) && Number.isFinite(p) && p > 0);
  const total = known.reduce((sum, [, p]) => sum + p, 0);
  return total > 0 ? known.map(([value, p]) => ({ value, probability: p / total })) : [];
}

/** The answers checked against the bank: known questions, known options, each question once. */
function checkedAnswers(given: z.output<typeof ProfileQuestionnaireBody>['answers']): QuestionnaireAnswer[] {
  const seen = new Set<string>();
  return given.map((answer) => {
    const question = questionById(answer.questionId);
    if (!question) throw invalid(`Unknown question ${answer.questionId}`);
    if (seen.has(question.id)) throw invalid(`Question ${question.id} was answered twice`);
    seen.add(question.id);
    const optionId = answer.optionId ?? null;
    if (optionId !== null && !question.options.some((option) => option.id === optionId)) {
      throw invalid(`Unknown answer for question ${question.id}`);
    }
    return { questionId: question.id, optionId, text: question.kind === 'text' ? (answer.text ?? null) : null };
  });
}

/** The classifier's probabilities for the case; 503 when it is missing, down or slow. */
async function classified(
  deps: ServiceDeps,
  {
    missionId,
    text,
    answered,
    answers,
  }: { missionId: string; text: string; answered: string; answers: readonly QuestionnaireAnswer[] },
): Promise<CategoryProbability[]> {
  if (!deps.categoryClassifier) throw unavailable('The questionnaire service is not set up');
  try {
    const raw = await deps.categoryClassifier.classify({
      text: [text, answered].filter(Boolean).join('\n\n'),
      answers,
    });
    return checkedProbabilities(raw);
  } catch (error) {
    if (!(error instanceof ClassifierError)) throw error;
    logAndReport(deps.log, error, {
      source: 'profileQuestionnaire',
      message: 'The profile questionnaire failed',
      fields: { missionId },
    });
    throw unavailable('The questionnaire service is not available now. Fill the profile by hand.');
  }
}

interface Case {
  /** What the classifier is told about the case besides the answers; empty when only the answers go. */
  text: string;
  age: number | null;
  /** Only for the log of a failure. */
  logId: string;
}

/** The steps both routes share: the answers checked, the age answered, the classifier asked, the next question chosen. */
async function stepOf(
  deps: ServiceDeps,
  { text, age, logId }: Case,
  body: { answers: z.output<typeof ProfileQuestionnaireBody>['answers']; finish: boolean },
) {
  const given = checkedAnswers(body.answers);
  const auto = given.some(({ questionId }) => questionId === 'age') ? null : ageAnswer(age);
  const answers = auto ? [auto, ...given] : given;
  const answered = answersAsText(answers);
  const judged = hasEnoughText(text) || answers.some(({ questionId, optionId }) => questionId !== 'age' && optionId);
  const probabilities = judged ? await classified(deps, { missionId: logId, text, answered, answers }) : [];
  const asked = questionnaireState(answers, probabilities.length ? probabilities : categoriesFromAnswers([]));
  const state = body.finish ? { ...asked, next: null, stopReason: 'stopped' as const } : asked;
  const facts = factsOf(answers);
  const response: ProfileQuestionnaire = {
    categories: probabilities.length ? state.categories : [],
    next: state.next && {
      id: state.next.id,
      text: state.next.text,
      kind: state.next.kind,
      options: state.next.options.map(({ id, label }) => ({ id, label })),
    },
    stopReason: state.stopReason,
    judged: probabilities.length > 0,
    facts,
  };
  return { response, facts, judged: probabilities.length > 0 };
}

/**
 * One step of the profile questionnaire (UC-C22): from the answers so far, the category probabilities and the next
 * question. The case text (without the name and contacts) and the answers go to the classifier; the age of the mission
 * answers the age question. Nothing is saved, and when the commander finishes it (`finish`) the Timeline records, once, that it was run.
 * A classifier that is missing, down or slow gives 503 and the commander picks the profile by hand.
 */
export async function questionnaireStep(
  deps: ServiceDeps,
  input: { missionId: string; actor: Actor; body: z.output<typeof ProfileQuestionnaireBody> },
): Promise<ProfileQuestionnaire> {
  const mission = await getMission(deps.db, input.missionId);
  if (!canEditMissionDetails(mission.status)) throw missionEnded('An ended mission gets no questionnaire');
  const description =
    input.body.text ??
    [mission.missingPerson.description, mission.missingPerson.additionalInfo].filter(Boolean).join('\n');
  const text = redactContacts(redactName(description, mission.missingPerson.name)).trim();
  const { response, facts, judged } = await stepOf(
    deps,
    { text, age: mission.missingPerson.age, logId: input.missionId },
    input.body,
  );
  if (input.body.finish && judged) {
    const fields = facts.mobility ? (['lpbCategory', 'mobility'] as const) : (['lpbCategory'] as const);
    await recordSuggestion(deps, { mission, actor: input.actor, fields: [...fields] });
  }
  return response;
}

/**
 * The questionnaire an admin runs while opening a mission (UC-C02), before it exists. Only the answers and the age
 * answer go to the classifier: no description, name or contact, since there is no mission to take them from and the
 * admin's typing is not sent. Nothing is saved or recorded.
 */
export async function adminQuestionnaireStep(
  deps: ServiceDeps,
  body: z.output<typeof AdminProfileQuestionnaireBody>,
): Promise<ProfileQuestionnaire> {
  return (await stepOf(deps, { text: '', age: body.age, logId: 'admin' }, { answers: body.answers, finish: false }))
    .response;
}
