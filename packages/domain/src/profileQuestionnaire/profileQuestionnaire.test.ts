import { describe, expect, it } from 'vitest';
import { hasLpbCategory } from '../missionProfile';
import {
  QUESTION_BANK,
  ageAnswer,
  answersAsText,
  categoriesFromAnswers,
  factsOf,
  questionById,
  questionnaireState,
  answerLikelihood,
  expectedGainBits,
  MAX_QUESTIONS,
} from '.';

describe('the question bank', () => {
  it('points only to categories of the book and has unique ids', () => {
    const ids = QUESTION_BANK.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of QUESTION_BANK) {
      expect(new Set(question.options.map((option) => option.id)).size).toBe(question.options.length);
      for (const option of question.options) {
        for (const category of option.categories ?? []) expect(hasLpbCategory(category), category).toBe(true);
      }
    }
  });
});

describe('ageAnswer', () => {
  it.each([
    [2, '1-3'],
    [5, '4-6'],
    [12, '10-12'],
    [15, '13-15'],
    [16, 'adult'],
    [70, 'adult'],
  ])('puts %i in %s', (age, band) => expect(ageAnswer(age)?.optionId).toBe(band));
  it('is nothing when the age is not known', () => expect(ageAnswer(null)).toBeNull());
});

describe('categoriesFromAnswers', () => {
  it('is even without answers', () => {
    const categories = categoriesFromAnswers([]);
    expect(categories.reduce((sum, c) => sum + c.probability, 0)).toBeCloseTo(1);
    expect(new Set(categories.map((c) => c.probability.toFixed(6))).size).toBe(1);
  });
  it('moves to the category the answers point to', () => {
    const best = (answers: Parameters<typeof categoriesFromAnswers>[0]) =>
      [...categoriesFromAnswers(answers)].sort((a, b) => b.probability - a.probability)[0];
    expect(best([{ questionId: 'condition', optionId: 'autism' }])?.value).toBe('autistic');
    expect(best([{ questionId: 'age', optionId: '4-6' }])?.value).toBe('child-4-6');
  });
  it('ignores a skipped question and an unknown one', () => {
    expect(
      categoriesFromAnswers([
        { questionId: 'condition', optionId: null },
        { questionId: 'nope', optionId: 'x' },
      ]),
    ).toEqual(categoriesFromAnswers([]));
  });
});

describe('questionnaireState', () => {
  it('starts with the question that separates the categories best', () => {
    const answers = [{ questionId: 'age', optionId: 'adult' }];
    const state = questionnaireState(answers, categoriesFromAnswers(answers));
    expect(state.next?.id).toBe('activity');
    expect(state.stopReason).toBeNull();
  });
  it('never asks a question twice', () => {
    const answers = [{ questionId: 'activity', optionId: 'hike' }];
    expect(questionnaireState(answers, categoriesFromAnswers(answers)).next?.id).not.toBe('activity');
  });
  it('skips the remaining category questions once confident and goes on to the facts', () => {
    const answers = [
      { questionId: 'condition', optionId: 'autism' },
      { questionId: 'activity', optionId: 'none' },
      { questionId: 'age', optionId: 'adult' },
      { questionId: 'circumstances', optionId: 'none' },
    ];
    const state = questionnaireState(answers, categoriesFromAnswers(answers));
    expect(state.categories[0]?.value).toBe('autistic');
    expect(['mobility', 'direction', 'destination']).toContain(state.next?.id);
  });
  it('ends at the limit, not counting the age', () => {
    const asked = QUESTION_BANK.filter((question) => question.id !== 'age').slice(0, MAX_QUESTIONS);
    const answers = asked.map((question) => ({ questionId: question.id, optionId: null }));
    expect(questionnaireState(answers, categoriesFromAnswers([])).stopReason).toBe('limit');
    expect(questionnaireState(answers.slice(1), categoriesFromAnswers([])).next).not.toBeNull();
  });
  it('ends when every question was asked', () => {
    const answers = QUESTION_BANK.map((question) => ({ questionId: question.id, optionId: null }));
    expect(questionnaireState(answers, categoriesFromAnswers([])).next).toBeNull();
  });
  it('lists the best three, best first', () => {
    const state = questionnaireState([], categoriesFromAnswers([{ questionId: 'activity', optionId: 'water' }]));
    expect(state.categories).toHaveLength(3);
    expect(state.categories.map((c) => c.value)).toEqual(expect.arrayContaining(['angler']));
  });
});

describe('factsOf and answersAsText', () => {
  const answers = [
    { questionId: 'mobility', optionId: 'limited' },
    { questionId: 'direction', optionId: 'ne' },
    { questionId: 'destination', text: '  הכפר  ' },
    { questionId: 'activity', optionId: 'hike' },
  ];
  it('collects mobility, direction and destination', () => {
    expect(factsOf(answers)).toEqual({ mobility: 'limited', travelDirection: 'ne', destination: 'הכפר' });
  });
  it('sends choice answers only, never the destination text', () => {
    const text = answersAsText(answers);
    expect(text).toContain('טיול רגלי');
    expect(text).not.toContain('הכפר');
  });
  it('knows the questions', () => expect(questionById('mobility')?.kind).toBe('choice'));
});

describe('answerLikelihood and expectedGainBits', () => {
  const activity = QUESTION_BANK.find((question) => question.id === 'activity');
  it('is even for a category the question does not tell apart, and favours the option it points to', () => {
    const age = QUESTION_BANK.find((question) => question.id === 'mobility');
    if (!age || !activity) throw new Error('bank changed');
    expect(answerLikelihood(age, 'full', 'hiker')).toBeCloseTo(1 / 3, 5);
    expect(answerLikelihood(activity, 'hike', 'hiker')).toBeGreaterThan(answerLikelihood(activity, 'run', 'hiker'));
  });
  it('gives no gain for a question without options, and none once the category is certain', () => {
    const text = QUESTION_BANK.find((question) => question.kind === 'text');
    if (!text || !activity) throw new Error('bank changed');
    expect(expectedGainBits(text, categoriesFromAnswers([]))).toBe(0);
    expect(expectedGainBits(activity, [{ value: 'hiker', probability: 1 }])).toBeCloseTo(0, 5);
  });
});
