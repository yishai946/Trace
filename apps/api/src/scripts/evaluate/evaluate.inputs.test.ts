import { describe, expect, it } from 'vitest';
import type { IsraeliCase } from '@trace/schemas';
import { engineInputsOf } from './evaluate.inputs';

const point = { lat: 31.7, lon: 34.57, basis: 'approximated-from-text' } as const;
const base: IsraeliCase = {
  id: 'IL-099',
  missingOn: '2020-01-01',
  ageGroup: 'adult-18-64',
  ageYears: 30,
  isridCategory: 'hiker',
  terrain: 'desert',
  lastKnownPoint: point,
  foundPoint: point,
  reportedDistanceKm: null,
  hoursUntilFound: null,
  outcome: 'found-alive',
  sources: [{ url: 'https://example.com/a', publisher: 'x', publishedOn: '2020-01-02' }],
  notes: null,
};

describe('engineInputsOf', () => {
  it('maps the category and the terrain', () => {
    expect(engineInputsOf(base)).toEqual({ inputs: { categoryId: 'hiker', terrainType: 'dry-mountain' } });
    expect(engineInputsOf({ ...base, isridCategory: 'autism', terrain: 'urban' })).toEqual({
      inputs: { categoryId: 'autistic', terrainType: 'urban' },
    });
    expect(engineInputsOf({ ...base, isridCategory: 'child-13-15', terrain: 'forest' })).toEqual({
      inputs: { categoryId: 'youth-13-15', terrainType: 'temperate-mountain' },
    });
  });

  it('skips a case without both points or without a category', () => {
    expect(engineInputsOf({ ...base, lastKnownPoint: null })).toEqual({ skipped: 'no last known point' });
    expect(engineInputsOf({ ...base, foundPoint: null })).toEqual({ skipped: 'no found point' });
    expect(engineInputsOf({ ...base, isridCategory: 'other' })).toHaveProperty('skipped');
  });
});
