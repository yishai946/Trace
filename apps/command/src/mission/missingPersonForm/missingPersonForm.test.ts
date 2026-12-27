import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { describe, expect, it } from 'vitest';
import {
  AGE_MESSAGE,
  MAX_AGE,
  ageError,
  emptyProfileFields,
  hasCategory,
  profileFields,
  toMissingPerson,
  toProfile,
} from './index';

describe('ageError', () => {
  it('accepts an empty age and whole numbers up to the maximum', () => {
    expect(ageError('')).toBeUndefined();
    expect(ageError('  ')).toBeUndefined();
    expect(ageError('0')).toBeUndefined();
    expect(ageError(` ${MAX_AGE} `)).toBeUndefined();
  });

  it('refuses anything else', () => {
    for (const age of ['131', '-1', '4.5', 'abc', '1e2']) expect(ageError(age)).toBe(AGE_MESSAGE);
  });
});

describe('toMissingPerson', () => {
  it('trims text, turns blanks into null and parses the age and the time', () => {
    const disappearedAt = '2026-03-04T05:06';
    expect(
      toMissingPerson({
        personName: ' Dana ',
        age: ' 12 ',
        disappearedAt,
        description: ' ',
        additionalInfo: 'x ',
        ...emptyProfileFields,
      }),
    ).toEqual({
      name: 'Dana',
      age: 12,
      disappearedAt: '2026-03-04T03:06:00.000Z',
      description: null,
      additionalInfo: 'x',
      profile: toProfile(emptyProfileFields),
    });
  });

  it('gives null for an empty age and an empty time', () => {
    const body = toMissingPerson({
      personName: '',
      age: '',
      disappearedAt: '',
      description: '',
      additionalInfo: '',
      ...emptyProfileFields,
    });
    expect(body).toMatchObject({ name: null, age: null, disappearedAt: null, description: null, additionalInfo: null });
  });
});

describe('the behavioural profile (UC-C21)', () => {
  const filled = {
    lpbCategory: 'hiker',
    terrainType: 'dry-mountain',
    mobility: 'limited',
    destination: ' המעיין ',
    destinationPosition: [35.2, 31.7] as [number, number],
    travelDirection: 'ne',
  };

  it('sends the chosen values and trims the destination', () => {
    expect(toProfile(filled)).toEqual({ ...filled, destination: 'המעיין' });
  });

  it('sends null for what is not set, a category the book lacks and a value outside its list', () => {
    expect(toProfile(emptyProfileFields)).toEqual({
      lpbCategory: null,
      terrainType: null,
      mobility: null,
      destination: null,
      destinationPosition: null,
      travelDirection: null,
    });
    expect(toProfile({ ...filled, lpbCategory: 'astronaut', terrainType: 'swamp' })).toMatchObject({
      lpbCategory: null,
      terrainType: null,
    });
  });

  it('fills the inputs from a saved profile and empties what is null', () => {
    const profile = {
      ...EMPTY_MISSION_PROFILE,
      lpbCategory: 'hiker',
      destination: 'המעיין',
      destinationPosition: [35.2, 31.7] as [number, number],
      terrainType: 'dry-mountain' as const,
      travelDirection: 'ne' as const,
    };
    expect(profileFields(profile)).toEqual({ ...filled, destination: 'המעיין', mobility: '' });
  });

  it('knows whether a category is chosen', () => {
    expect(hasCategory({ lpbCategory: '' })).toBe(false);
    expect(hasCategory({ lpbCategory: 'hiker' })).toBe(true);
  });
});
