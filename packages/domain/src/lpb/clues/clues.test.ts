import { describe, expect, it } from 'vitest';
import { SIGHTING_SOURCES } from '../../sighting';
import { CLUE_STRENGTHS, MAX_CLUES_MASS, clueStrength } from './index';

describe('the strength of a clue', () => {
  it('is defined for every kind of report and marked as our own estimate', () => {
    for (const source of SIGHTING_SOURCES) {
      const strength = clueStrength(source);
      expect(strength.origin).toBe('estimate');
      expect(strength.mass).toBeGreaterThan(0);
      expect(strength.mass).toBeLessThan(MAX_CLUES_MASS);
      expect(strength.spreadMeters).toBeGreaterThan(0);
      expect(strength.note.length).toBeGreaterThan(0);
    }
  });

  it('puts a clue the reporter saw themself above an eyewitness one, and narrower', () => {
    expect(CLUE_STRENGTHS.self.mass).toBeGreaterThan(CLUE_STRENGTHS.witness.mass);
    expect(CLUE_STRENGTHS.self.spreadMeters).toBeLessThan(CLUE_STRENGTHS.witness.spreadMeters);
  });
});
