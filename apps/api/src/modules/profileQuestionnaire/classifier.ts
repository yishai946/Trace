import { categoriesFromAnswers, type QuestionnaireAnswer } from '@trace/domain';

/**
 * What the classifier reads: the case text without the name or contacts followed by the answers as text. The answers
 * themselves are for stand-ins that need no service; the real service reads only `text`.
 */
export interface CategoryRequest {
  text: string;
  answers: readonly QuestionnaireAnswer[];
}

/** Decides which category of the book the case falls into; probabilities by category id. */
export interface CategoryClassifier {
  classify(request: CategoryRequest): Promise<Record<string, number>>;
}

/** The service is down, slow, refused the request or answered something that is not a classification. */
export class ClassifierError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ClassifierError';
  }
}

/** The classifier of local runs and tests: the answers alone, by the bank's likelihoods. Never used in production. */
export const answersOnlyClassifier: CategoryClassifier = {
  classify: async ({ answers }) =>
    Object.fromEntries(categoriesFromAnswers(answers).map(({ value, probability }) => [value, probability])),
};
