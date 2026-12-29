import { describe, expect, it } from 'vitest';
import { countOf, navCount } from '.';

describe('countOf', () => {
  it('uses the singular for one, with no number', () => {
    expect(countOf(1, 'אזור אחד', 'אזורים')).toBe('אזור אחד');
  });

  it('puts the number before the plural', () => {
    expect(countOf(3, 'אזור אחד', 'אזורים')).toBe('3 אזורים');
    expect(countOf(0, 'אזור אחד', 'אזורים')).toBe('0 אזורים');
  });

  it('uses the wording for none when given', () => {
    expect(countOf(0, 'אזור אחד', 'אזורים', 'אין אזורים')).toBe('אין אזורים');
  });
});

describe('navCount', () => {
  it('counts active SOS and new items in the gender of what they are', () => {
    expect([navCount('timeline', 1), navCount('timeline', 2)]).toEqual(['קריאת SOS פעילה אחת', '2 קריאות SOS פעילות']);
    expect([navCount('sightings', 1), navCount('sightings', 2)]).toEqual(['אחת חדשה', '2 חדשות']);
    expect([navCount('reports', 1), navCount('reports', 3)]).toEqual(['אחד חדש', '3 חדשים']);
  });
});
