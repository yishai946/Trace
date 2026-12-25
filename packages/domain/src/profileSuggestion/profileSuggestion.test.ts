import { describe, expect, it } from 'vitest';
import {
  LOW_CONFIDENCE_BELOW,
  MIN_SUGGESTION_TEXT_LENGTH,
  hasEnoughText,
  isLowConfidence,
  optionsToShow,
  redactContacts,
  redactName,
} from './index';

describe('redactName', () => {
  it('removes every part of the name, whatever the case and whatever prefix a Hebrew word carries', () => {
    const text = 'נועם אברהם נעלם. אמרו ש-נועם אוהב לטייל, ולנועם יש מקל. Noam Abraham went out.';
    const redacted = redactName(text, 'נועם אברהם');
    expect(redacted).not.toMatch(/נועם|אברהם/);
    expect(redacted).toContain('נעלם');
    expect(redactName('Noam and noam', 'NOAM')).not.toMatch(/noam/i);
  });

  it('leaves the text as it is without a name', () => {
    expect(redactName('מטייל בן 70', null)).toBe('מטייל בן 70');
    expect(redactName('מטייל בן 70', '  ')).toBe('מטייל בן 70');
  });

  it('removes a one-letter part only as a whole word', () => {
    expect(redactName('א ואבא ג', 'א')).toBe('הנעדר ואבא ג');
  });
});

describe('confidence', () => {
  const options = (...probabilities: number[]) =>
    probabilities.map((probability, i) => ({ value: `v${i}`, probability }));

  it('is low when the best option is under the threshold', () => {
    expect(isLowConfidence(options(LOW_CONFIDENCE_BELOW - 0.01, 0.2))).toBe(true);
    expect(isLowConfidence(options(LOW_CONFIDENCE_BELOW))).toBe(false);
    expect(isLowConfidence([])).toBe(true);
  });

  it('shows the best option, or the best three when the confidence is low', () => {
    expect(optionsToShow(options(0.9, 0.05, 0.03, 0.02))).toHaveLength(1);
    expect(optionsToShow(options(0.4, 0.3, 0.2, 0.1))).toHaveLength(3);
    expect(optionsToShow([])).toEqual([]);
  });
});

describe('hasEnoughText', () => {
  it('needs a few words, not just spaces', () => {
    expect(hasEnoughText('   ')).toBe(false);
    expect(hasEnoughText('א'.repeat(MIN_SUGGESTION_TEXT_LENGTH - 1))).toBe(false);
    expect(hasEnoughText(` ${'א'.repeat(MIN_SUGGESTION_TEXT_LENGTH)} `)).toBe(true);
  });
});

describe('redaction edge cases', () => {
  it('keeps words that only contain a short name part', () => {
    expect(redactName('בנים ובן דודו נעלמו', 'בן')).toBe('בנים הנעדר דודו נעלמו');
  });

  it('removes a one-letter part and the longest part first', () => {
    expect(redactName('נועם אברהם ו נעלמו', 'נועם א ברהם')).not.toMatch(/נועם/);
    expect(redactName('Dan-El left', 'Dan El')).not.toMatch(/Dan|El\b/);
  });

  it('removes phone numbers, ID numbers and e-mails but keeps ages and heights', () => {
    const text = 'טלפון 052-1234567, ת.ז. 123456789, a@b.co, בן 7 וגובה 120';
    const out = redactContacts(text);
    expect(out).not.toMatch(/1234567|123456789|a@b\.co/);
    expect(out).toContain('בן 7 וגובה 120');
  });
});
