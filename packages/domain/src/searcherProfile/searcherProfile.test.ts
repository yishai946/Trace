import { describe, expect, it } from 'vitest';
import { isProfileLink, isSearcherProfileEmpty, routeWeightOf, type SearcherProfileContent } from '.';

const empty: SearcherProfileContent = {
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
};

describe('isSearcherProfileEmpty', () => {
  it('is empty with nothing filled in', () => {
    expect(isSearcherProfileEmpty(empty)).toBe(true);
    expect(isSearcherProfileEmpty({ ...empty, organization: '', note: '' })).toBe(true);
  });

  it('is not empty once any field is filled in', () => {
    expect(isSearcherProfileEmpty({ ...empty, fitness: 'high' })).toBe(false);
    expect(isSearcherProfileEmpty({ ...empty, experience: 'none' })).toBe(false);
    expect(isSearcherProfileEmpty({ ...empty, skills: ['drone'] })).toBe(false);
    expect(isSearcherProfileEmpty({ ...empty, equipment: ['gps'] })).toBe(false);
    expect(isSearcherProfileEmpty({ ...empty, organization: 'יחידת חילוץ' })).toBe(false);
    expect(isSearcherProfileEmpty({ ...empty, links: ['https://example.org'] })).toBe(false);
    expect(isSearcherProfileEmpty({ ...empty, note: 'מכיר את האזור' })).toBe(false);
  });
});

describe('isProfileLink', () => {
  it('takes https links', () => {
    expect(isProfileLink('https://example.org/unit')).toBe(true);
    expect(isProfileLink('https://sub.example.co.il:8443/a?b=c#d')).toBe(true);
  });

  it('refuses other schemes, credentials, text and very long links', () => {
    expect(isProfileLink('http://example.org')).toBe(false);
    expect(isProfileLink('javascript:alert(1)')).toBe(false);
    expect(isProfileLink('ftp://example.org')).toBe(false);
    expect(isProfileLink('https://user:pass@example.org')).toBe(false);
    expect(isProfileLink('example.org')).toBe(false);
    expect(isProfileLink('')).toBe(false);
    expect(isProfileLink(`https://example.org/${'a'.repeat(300)}`)).toBe(false);
  });
});

describe('routeWeightOf', () => {
  it('gives a fitter searcher more walking, and the norm to one who did not say', () => {
    expect(routeWeightOf('high')).toBeGreaterThan(routeWeightOf('medium'));
    expect(routeWeightOf('low')).toBeLessThan(routeWeightOf('medium'));
    expect(routeWeightOf(null)).toBe(1);
  });
});
