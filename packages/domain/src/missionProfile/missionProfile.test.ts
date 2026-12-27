import { describe, expect, it } from 'vitest';
import {
  MISSION_PROFILE_FIELDS,
  TRAVEL_DIRECTIONS,
  changedProfileFields,
  hasLpbCategory,
  profileChangesText,
  type MissionProfileValues,
  profileSuggestedText,
} from './index';

const empty: MissionProfileValues = {
  lpbCategory: null,
  terrainType: null,
  mobility: null,
  destination: null,
  destinationPosition: null,
  travelDirection: null,
};

describe('changedProfileFields', () => {
  it('is empty when nothing changed', () => {
    expect(changedProfileFields(empty, { ...empty })).toEqual([]);
  });

  it('lists the changed fields in form order', () => {
    const after: MissionProfileValues = { ...empty, travelDirection: 'ne', lpbCategory: 'hiker', mobility: 'limited' };
    expect(changedProfileFields(empty, after)).toEqual(['lpbCategory', 'mobility', 'travelDirection']);
  });

  it('compares the destination position by value, not by reference', () => {
    const placed = { ...empty, destinationPosition: [35.1, 31.8] as [number, number] };
    expect(changedProfileFields(placed, { ...empty, destinationPosition: [35.1, 31.8] })).toEqual([]);
    expect(changedProfileFields(placed, { ...empty, destinationPosition: [35.2, 31.8] })).toEqual([
      'destinationPosition',
    ]);
    expect(changedProfileFields(empty, placed)).toEqual(['destinationPosition']);
  });

  it('sees a cleared value as a change', () => {
    expect(changedProfileFields({ ...empty, destination: 'המעיין' }, empty)).toEqual(['destination']);
  });
});

describe('profileChangesText', () => {
  it('names the changed fields', () => {
    expect(profileChangesText(['lpbCategory', 'mobility'])).toBe('הפרופיל ההתנהגותי עודכן: קטגוריה, ניידות');
  });
});

describe('hasLpbCategory', () => {
  it('is true only for a category of the book', () => {
    expect(hasLpbCategory(null)).toBe(false);
    expect(hasLpbCategory('not-a-category')).toBe(false);
    expect(hasLpbCategory('hiker')).toBe(true);
  });
});

describe('the lists', () => {
  it('has eight compass directions and a label for every field', () => {
    expect(TRAVEL_DIRECTIONS).toHaveLength(8);
    expect(MISSION_PROFILE_FIELDS).toHaveLength(6);
  });
});

describe('profile suggestion on the Timeline (UC-C22)', () => {
  it('names the fields that got a suggestion', () => {
    expect(profileSuggestedText(['lpbCategory', 'mobility'])).toBe('התבקשה הצעת פרופיל מהתיאור: קטגוריה, ניידות');
  });

  it('adds the adopted values to a profile change', () => {
    expect(profileChangesText(['terrainType', 'mobility'], { mobility: 'limited', terrainType: 'urban' })).toBe(
      'הפרופיל ההתנהגותי עודכן: סוג שטח, ניידות. אומץ מההצעה: סוג שטח: עירוני, ניידות: מוגבלת',
    );
    expect(profileChangesText(['mobility'], {})).toBe('הפרופיל ההתנהגותי עודכן: ניידות');
  });
});
