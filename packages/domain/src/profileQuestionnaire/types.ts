import type { MobilityLevel, TravelDirection } from '../missionProfile';

/** What an answer sets on the profile besides the category: facts the commander sees, none of them in the map. */
export interface AnswerFacts {
  mobility?: MobilityLevel;
  travelDirection?: TravelDirection;
}

export interface QuestionOption {
  id: string;
  label: string;
  /** The categories this answer is typical of. A category no option of the question lists is not told apart by it. */
  categories?: readonly string[];
  facts?: AnswerFacts;
}

export interface Question {
  id: string;
  text: string;
  /** `text` is a free answer (the known destination): it is kept for the commander and never sent to the service. */
  kind: 'choice' | 'text';
  options: readonly QuestionOption[];
}

/** One answer of the commander: an option of a choice question, or the text of a text question. */
export interface QuestionnaireAnswer {
  questionId: string;
  optionId?: string | null;
  text?: string | null;
}

export type StopReason = 'confident' | 'no-more-questions' | 'limit' | 'stopped';

export interface CategoryProbability {
  value: string;
  probability: number;
}
