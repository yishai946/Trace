import { describe, expect, it } from 'vitest';
import {
  LOW_CONFIDENCE_BELOW,
  MIN_SUGGESTION_TEXT_LENGTH,
  hasEnoughText,
  isLowConfidence,
  optionsToShow,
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

  it('does not treat one-letter parts as names', () => {
    expect(redactName('א ב ג', 'א')).toBe('א ב ג');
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
