import { LPB_CATEGORY_INFO } from '../lpb/categories';
import type { MobilityLevel, TravelDirection } from '../missionProfile';
import { QUESTION_BANK } from './bank';
import type { CategoryProbability, Question, QuestionnaireAnswer, StopReason } from './types';

export { QUESTION_BANK } from './bank';
export type * from './types';

/** Questions stop once the best category reaches this probability. Our choice: the spec gives no number (#915). */
export const CONFIDENT_AT = 0.8;
/** The most questions asked in one run (the age answered from the mission does not count). */
export const MAX_QUESTIONS = 6;
/** A question that cuts the uncertainty by less than this many bits is not worth the commander's time. */
export const MIN_USEFUL_GAIN_BITS = 0.05;
/** How likely an answer is for a category the answer does not point to, relative to one it does. */
const OFF_TARGET = 0.05;

export const questionById = (id: string): Question | undefined => QUESTION_BANK.find((question) => question.id === id);

/** The age answer taken from the mission's age, so the commander is not asked what is already known. */
export function ageAnswer(age: number | null): QuestionnaireAnswer | null {
  if (age === null || age < 0) return null;
  const bands: [number, string][] = [
    [3, '1-3'],
    [6, '4-6'],
    [9, '7-9'],
    [12, '10-12'],
    [15, '13-15'],
  ];
  const band = bands.find(([upTo]) => age <= upTo)?.[1] ?? 'adult';
  return { questionId: 'age', optionId: band };
}

const entropy = (probabilities: readonly number[]) =>
  -probabilities.reduce((sum, p) => (p > 0 ? sum + p * Math.log2(p) : sum), 0);

/** How likely `optionId` is as the answer of `question` for a person of `categoryId`. */
export function answerLikelihood(question: Question, optionId: string, categoryId: string): number {
  const options = question.options;
  const pointing = options.filter((option) => option.categories?.includes(categoryId));
  if (pointing.length === 0 || pointing.length === options.length) return 1 / options.length;
  const target = pointing.some((option) => option.id === optionId);
  return target ? (1 - OFF_TARGET) / pointing.length : OFF_TARGET / (options.length - pointing.length);
}

const uniform = (): CategoryProbability[] =>
  LPB_CATEGORY_INFO.map(({ id }) => ({ value: id, probability: 1 / LPB_CATEGORY_INFO.length }));

const normalised = (weights: CategoryProbability[]): CategoryProbability[] => {
  const total = weights.reduce((sum, { probability }) => sum + probability, 0);
  return total > 0 ? weights.map(({ value, probability }) => ({ value, probability: probability / total })) : uniform();
};

/** The categories after one answer, by Bayes' rule over the question bank's likelihoods. */
function afterAnswer(prior: CategoryProbability[], question: Question, optionId: string): CategoryProbability[] {
  return normalised(
    prior.map(({ value, probability }) => ({
      value,
      probability: probability * answerLikelihood(question, optionId, value),
    })),
  );
}

/** The categories from the answers alone, with no service: the stand-in classifier for tests and local runs. */
export function categoriesFromAnswers(answers: readonly QuestionnaireAnswer[]): CategoryProbability[] {
  return answers.reduce((prior, answer) => {
    const question = questionById(answer.questionId);
    return question && answer.optionId ? afterAnswer(prior, question, answer.optionId) : prior;
  }, uniform());
}

/** The expected drop in uncertainty about the category, in bits, from asking `question` now. */
export function expectedGainBits(question: Question, prior: readonly CategoryProbability[]): number {
  if (question.options.length === 0) return 0;
  const before = entropy(prior.map(({ probability }) => probability));
  const after = question.options.reduce((sum, option) => {
    const chance = prior.reduce(
      (s, { value, probability }) => s + probability * answerLikelihood(question, option.id, value),
      0,
    );
    if (chance <= 0) return sum;
    const posterior = afterAnswer([...prior], question, option.id).map(({ probability }) => probability);
    return sum + chance * entropy(posterior);
  }, 0);
  return before - after;
}

/** A question that tells no category apart: it only fills a fact of the profile. */
const isFactQuestion = (question: Question) => question.options.every((option) => !option.categories);

export interface QuestionnaireState {
  /** The three most likely categories, best first. */
  categories: CategoryProbability[];
  next: Question | null;
  stopReason: StopReason | null;
}

/**
 * What to ask next given the answers and the service's probabilities. Category questions come first, the one that
 * separates the likely categories best, until the best category is confident, nothing useful is left, or the limit is
 * reached; then the quick fact questions (mobility, direction, destination) that the map does not use but the commander
 * wants on the profile. `null` as next means the questionnaire is over.
 */
export function questionnaireState(
  answers: readonly QuestionnaireAnswer[],
  probabilities: readonly CategoryProbability[],
): QuestionnaireState {
  const categories = [...probabilities].sort((a, b) => b.probability - a.probability).slice(0, 3);
  const asked = new Set(answers.map(({ questionId }) => questionId));
  const unasked = QUESTION_BANK.filter((question) => !asked.has(question.id));
  const count = answers.filter(({ questionId }) => questionId !== 'age').length;
  const confident = (categories[0]?.probability ?? 0) >= CONFIDENT_AT;
  if (count >= MAX_QUESTIONS) {
    return {
      categories,
      next: null,
      stopReason: unasked.length ? 'limit' : confident ? 'confident' : 'no-more-questions',
    };
  }
  const useful = confident
    ? []
    : unasked
        .map((question) => ({ question, gain: expectedGainBits(question, probabilities) }))
        .filter(({ gain }) => gain >= MIN_USEFUL_GAIN_BITS)
        .sort((a, b) => b.gain - a.gain);
  const next = useful[0]?.question ?? unasked.find(isFactQuestion) ?? null;
  return { categories, next, stopReason: next ? null : confident ? 'confident' : 'no-more-questions' };
}

export interface QuestionnaireFacts {
  mobility: MobilityLevel | null;
  travelDirection: TravelDirection | null;
  destination: string | null;
}

/** The profile facts the answers gave. */
export function factsOf(answers: readonly QuestionnaireAnswer[]): QuestionnaireFacts {
  const facts: QuestionnaireFacts = { mobility: null, travelDirection: null, destination: null };
  for (const answer of answers) {
    const question = questionById(answer.questionId);
    if (question?.kind === 'text') facts.destination = answer.text?.trim() || null;
    const given = question?.options.find((option) => option.id === answer.optionId)?.facts;
    facts.mobility = given?.mobility ?? facts.mobility;
    facts.travelDirection = given?.travelDirection ?? facts.travelDirection;
  }
  return facts;
}

/** The answers as text for the service: choice answers only; the free text of a text question never leaves. */
export function answersAsText(answers: readonly QuestionnaireAnswer[]): string {
  return answers
    .flatMap((answer) => {
      const question = questionById(answer.questionId);
      const option = question?.options.find(({ id }) => id === answer.optionId);
      return question && option ? [`${question.text} ${option.label}`] : [];
    })
    .join('\n');
}
