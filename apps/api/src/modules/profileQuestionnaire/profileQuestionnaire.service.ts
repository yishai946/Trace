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
import type { ProfileQuestionnaire, ProfileQuestionnaireBody } from '@trace/schemas';
import type { z } from 'zod';
import type { Actor } from '../../auth/auth.plugin';
import { AppError, missionEnded } from '../../errors';
import { logAndReport } from '../../monitoring';
import { getMission } from '../missions/missions.read';
import type { ServiceDeps } from '../serviceDeps';
import { recordSuggestion } from '../profileSuggestion/profileSuggestion.record';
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
  const given = checkedAnswers(input.body.answers);
  const auto = given.some(({ questionId }) => questionId === 'age') ? null : ageAnswer(mission.missingPerson.age);
  const answers = auto ? [auto, ...given] : given;
  const description =
    input.body.text ??
    [mission.missingPerson.description, mission.missingPerson.additionalInfo].filter(Boolean).join('\n');
  const text = redactContacts(redactName(description, mission.missingPerson.name)).trim();
  const answered = answersAsText(answers);
  const judged = hasEnoughText(text) || answers.some(({ questionId, optionId }) => questionId !== 'age' && optionId);
  const probabilities = judged ? await classified(deps, { missionId: input.missionId, text, answered, answers }) : [];
  const asked = questionnaireState(answers, probabilities.length ? probabilities : categoriesFromAnswers([]));
  const state = input.body.finish ? { ...asked, next: null, stopReason: 'stopped' as const } : asked;
  const facts = factsOf(answers);
  if (input.body.finish && probabilities.length > 0) {
    const fields = facts.mobility ? (['lpbCategory', 'mobility'] as const) : (['lpbCategory'] as const);
    await recordSuggestion(deps, { mission, actor: input.actor, fields: [...fields] });
  }
  return {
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
}
