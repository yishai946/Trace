import { MAX_DESTINATION_LENGTH, MAX_SUGGESTION_TEXT_LENGTH, MOBILITY_LEVELS, TRAVEL_DIRECTIONS } from '@trace/domain';
import { z } from 'zod';

/** One answer: an option of a choice question (null skips it), or the text of the text question. */
export const QuestionnaireAnswerBody = z.object({
  questionId: z.string().min(1).max(40),
  optionId: z.string().min(1).max(40).nullable().default(null),
  text: z.string().max(MAX_DESTINATION_LENGTH).nullable().default(null),
});

/**
 * UC-C22: the answers given so far, and optionally the text to read instead of the mission's description. The
 * questionnaire keeps no state on the server: every call carries all the answers. Nothing is saved.
 */
export const ProfileQuestionnaireBody = z.object({
  answers: z.array(QuestionnaireAnswerBody).max(20).default([]),
  text: z.string().max(MAX_SUGGESTION_TEXT_LENGTH).nullable().default(null),
  /** The commander ends the questionnaire now ("סיים עכשיו" or approving the result): no further question, and the run is recorded on the Timeline once. */
  finish: z.boolean().default(false),
});

/**
 * POST /api/admin/profile-questionnaire (UC-C02): the questionnaire before the mission exists. Only the answers and the
 * age (which answers the age question) are sent: no text, name or contact reaches the classifier.
 */
export const AdminProfileQuestionnaireBody = z.object({
  answers: z.array(QuestionnaireAnswerBody).max(20).default([]),
  age: z.number().int().min(0).max(120).nullable().default(null),
});
export type AdminProfileQuestionnaireBody = z.input<typeof AdminProfileQuestionnaireBody>;

export const QuestionnaireQuestion = z.object({
  id: z.string(),
  text: z.string(),
  kind: z.enum(['choice', 'text']),
  options: z.array(z.object({ id: z.string(), label: z.string() })),
});

export const ProfileQuestionnaire = z
  .object({
    /** The three most likely categories, best first. Empty when there was nothing to go on. */
    categories: z.array(z.object({ value: z.string(), probability: z.number().min(0).max(1) })).max(3),
    /** The next question, or null when the questionnaire is over. */
    next: QuestionnaireQuestion.nullable(),
    stopReason: z.enum(['confident', 'no-more-questions', 'limit', 'stopped']).nullable(),
    /** Whether any category was judged at all: false while there is too little to go on. */
    judged: z.boolean(),
    facts: z.object({
      mobility: z.enum(MOBILITY_LEVELS).nullable(),
      travelDirection: z.enum(TRAVEL_DIRECTIONS).nullable(),
      destination: z.string().nullable(),
    }),
  })
  .meta({ id: 'ProfileQuestionnaire' });

export type ProfileQuestionnaireBody = z.input<typeof ProfileQuestionnaireBody>;
export type ProfileQuestionnaire = z.infer<typeof ProfileQuestionnaire>;
