import type { Mission } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../../api';
import { mission as savedMission } from '../../../mission/fixtures';
import { emptyProfileFields } from '../../../mission/missingPersonForm';
import {
  DETAILS_MESSAGES,
  fromMission,
  isChanged,
  saveErrorMessage,
  toUpdateBody,
  validate,
  type MissionDetailsForm,
} from '.';

// Built from local parts, so the tests hold in any time zone.
const disappearedAt = '2026-10-03T08:20:00.000Z';
const mission: Mission = {
  ...savedMission,
  missingPerson: {
    ...savedMission.missingPerson,
    disappearedAt,
    description: 'מעיל חום',
    additionalInfo: 'דמנציה קלה',
  },
};

const form = (changes: Partial<MissionDetailsForm> = {}): MissionDetailsForm => ({
  ...fromMission(mission),
  ...changes,
});

describe('fromMission', () => {
  it('fills the form with the mission as saved; missing values are empty', () => {
    expect(fromMission(savedMission)).toEqual({
      name: 'מסע 0412',
      personName: 'נועם אברהם',
      age: '74',
      disappearedAt: '',
      description: '',
      additionalInfo: '',
      ...emptyProfileFields,
    });
    expect(fromMission(mission).disappearedAt).toBe('2026-10-03T11:20');
  });
});

describe('validate', () => {
  it('flags a blank mission name', () => {
    expect(validate(form({ name: '   ' }))).toEqual({ name: DETAILS_MESSAGES.name });
    expect(validate(form())).toEqual({});
  });

  it('flags an age that is not a whole number from 0 to 130', () => {
    for (const age of ['131', '-1', '1.5', 'שבעים'])
      expect(validate(form({ age }))).toEqual({ age: DETAILS_MESSAGES.age });
    for (const age of ['', '0', '130']) expect(validate(form({ age }))).toEqual({});
  });
});

describe('validate disappearance time', () => {
  it('refuses a date without a time and a time without a date', () => {
    for (const disappearedAt of ['2026-12-23T', 'T16:00']) {
      expect(validate(form({ disappearedAt }))).toEqual({ disappearedAt: DETAILS_MESSAGES.disappearedAtHalf });
    }
  });

  it('refuses a time in the future', () => {
    const now = new Date('2026-12-23T18:00:00+02:00');
    expect(validate(form({ disappearedAt: '2026-12-23T23:59' }), now)).toEqual({
      disappearedAt: DETAILS_MESSAGES.disappearedAt,
    });
    expect(validate(form({ disappearedAt: '2026-12-23T16:00' }), now)).toEqual({});
  });
});

describe('toUpdateBody', () => {
  it('trims text, turns blanks into null and converts the age and the time', () => {
    expect(
      toUpdateBody(
        {
          name: ' מסע 0412 ',
          personName: '  ',
          age: ' 75 ',
          disappearedAt: '2026-10-03T11:20',
          description: ' מעיל חום ',
          additionalInfo: '',
          ...emptyProfileFields,
        },
        false,
      ),
    ).toEqual({
      name: 'מסע 0412',
      missingPerson: {
        name: null,
        age: 75,
        disappearedAt: '2026-10-03T08:20:00.000Z',
        description: 'מעיל חום',
        additionalInfo: null,
        profile: expect.objectContaining({ lpbCategory: null }),
      },
      notifySearchers: false,
    });
    expect(toUpdateBody(form({ age: '' }), false).missingPerson.age).toBeNull();
  });

  it("carries the commander's choice to notify the searchers", () => {
    expect(toUpdateBody(form(), true).notifySearchers).toBe(true);
    expect(toUpdateBody(form(), false).notifySearchers).toBe(false);
  });
});

describe('isChanged', () => {
  it('ignores surrounding spaces and sees any other change', () => {
    expect(isChanged(fromMission(mission), mission)).toBe(false);
    expect(isChanged(form({ name: ' מסע 0412 ', description: ' מעיל חום ', destination: '  ' }), mission)).toBe(false);
    const changes: Partial<MissionDetailsForm>[] = [
      { name: 'מסע 0413' },
      { personName: 'נועם' },
      { age: '75' },
      { disappearedAt: '2026-10-03T11:21' },
      { description: 'מעיל' },
      { additionalInfo: '' },
      { lpbCategory: 'hiker' },
      { terrainType: 'urban' },
      { experience: 'some' },
      { mobility: 'limited' },
      { destination: 'המעיין' },
      { travelDirection: 'n' },
    ];
    for (const change of changes) expect(isChanged(form(change), mission)).toBe(true);
  });
});

describe('saveErrorMessage', () => {
  it('explains each kind of failure in Hebrew', () => {
    const message = (code: ApiRequestError['code']) => saveErrorMessage(new ApiRequestError(500, code, 'x'));
    expect(message('NETWORK_ERROR')).toBe('אין חיבור לשרת. השינויים לא נשמרו.');
    expect(message('MISSION_ENDED')).toBe('המסע הסתיים. אי אפשר לשמור שינויים.');
    expect(message('VALIDATION_ERROR')).toBe('הפרטים אינם תקינים. בדקו את השדות ונסו שוב.');
    expect(message('FORBIDDEN')).toBe('המסע לא זמין לשינוי. רעננו את המסך.');
    expect(message('NOT_FOUND')).toBe('המסע לא זמין לשינוי. רעננו את המסך.');
    expect(saveErrorMessage(new Error('boom'))).toBe('השינויים לא נשמרו. נסו שוב.');
  });
});

describe('a value taken from a profile suggestion (UC-C22)', () => {
  const body = (mobility: string) => toUpdateBody({ ...form({ mobility }), adopted: { mobility: 'limited' } }, false);

  it('is reported while the field still holds it', () => {
    expect(body('limited').fromSuggestion).toEqual(['mobility']);
  });

  it('is not reported once the commander changes the field by hand', () => {
    expect(body('full').fromSuggestion).toBeUndefined();
    expect(toUpdateBody(form(), false).fromSuggestion).toBeUndefined();
  });
});
