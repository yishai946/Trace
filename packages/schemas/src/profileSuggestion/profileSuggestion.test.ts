import { describe, expect, it } from 'vitest';
import { ProfileSuggestion, ProfileSuggestionBody } from '.';

describe('ProfileSuggestionBody', () => {
  it('takes no text, or a text up to the limit', () => {
    expect(ProfileSuggestionBody.parse({}).text).toBeNull();
    expect(ProfileSuggestionBody.safeParse({ text: 'א'.repeat(4000) }).success).toBe(true);
    expect(ProfileSuggestionBody.safeParse({ text: 'א'.repeat(4001) }).success).toBe(false);
  });
});

describe('ProfileSuggestion', () => {
  const some = {
    enoughInformation: true,
    lpbCategory: [{ value: 'hiker', probability: 0.7 }],
    terrainType: [{ value: 'urban', probability: 0.5 }],
    mobility: [],
  };

  it('holds values of the lists only, at most three options per field', () => {
    expect(ProfileSuggestion.safeParse(some).success).toBe(true);
    expect(
      ProfileSuggestion.safeParse({ ...some, lpbCategory: [{ value: 'astronaut', probability: 1 }] }).success,
    ).toBe(false);
    expect(ProfileSuggestion.safeParse({ ...some, mobility: [{ value: 'full', probability: 1.5 }] }).success).toBe(
      false,
    );
    const four = ['full', 'limited', 'very-limited', 'full'].map((value) => ({ value, probability: 0.1 }));
    expect(ProfileSuggestion.safeParse({ ...some, mobility: four }).success).toBe(false);
  });
});
