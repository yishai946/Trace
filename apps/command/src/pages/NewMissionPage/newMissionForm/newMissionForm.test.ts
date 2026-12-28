import { CreateMissionBody } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import {
  defaultMissionName,
  emptyForm,
  formatCoordinate,
  hasPersonDetails,
  locationMissing,
  missingItems,
  missionName,
  parseLatLng,
  toCreateBody,
  hasUnsavedChanges,
} from '.';

const rally: [number, number] = [35.1335, 31.7835];
const lkp: [number, number] = [35.137, 31.769];
const placed = { ...emptyForm, lkp, lkpObservedAt: '2026-10-02T13:05', rally };
const now = new Date('2026-12-23T18:00:00+02:00');

describe('missingItems', () => {
  it('names what stops the mission from opening, in the order of the steps', () => {
    expect(missingItems(emptyForm, '', now)).toEqual(['נקודת נראה לאחרונה', 'נקודת כינוס', 'מנהל מסע']);
    expect(missingItems({ ...emptyForm, lkp }, '', now)).toEqual(['שעת הנראה לאחרונה', 'נקודת כינוס', 'מנהל מסע']);
    expect(missingItems(placed, 'c1', now)).toEqual([]);
  });

  it('refuses a last-seen time in the future', () => {
    expect(missingItems({ ...placed, lkpObservedAt: '2026-12-23T23:00' }, 'c1', now)).toEqual([
      'שעת הנראה לאחרונה (לא בעתיד)',
    ]);
  });

  it('leaves the commander out of what the first step needs', () => {
    expect(locationMissing(placed, now)).toEqual([]);
    expect(locationMissing(emptyForm, now)).toEqual(['נקודת נראה לאחרונה', 'נקודת כינוס']);
  });
});

describe('the second step', () => {
  it('has details once anything about the person is filled', () => {
    expect(hasPersonDetails(emptyForm, null)).toBe(false);
    expect(hasPersonDetails({ ...emptyForm, age: '7' }, null)).toBe(true);
    expect(hasPersonDetails(emptyForm, new File([], 'a.jpg'))).toBe(true);
  });
});

describe('missionName', () => {
  it('is the missing person, or a name made from the date and time', () => {
    expect(missionName({ personName: ' נועם ' }, now)).toBe('נועם');
    expect(missionName({ personName: '' }, now)).toBe(defaultMissionName(now));
    expect(defaultMissionName(now)).toBe('מסע 23/12 18:00');
  });
});

describe('toCreateBody', () => {
  it('builds a request the API accepts', () => {
    const body = toCreateBody({ ...placed, personName: 'נועם', age: '7' }, now);
    expect(CreateMissionBody.safeParse(body).success).toBe(true);
    expect(body.name).toBe('נועם');
    expect(body.rallyPoint.coordinates).toEqual(rally);
  });

  it('opens with a made-up name and no person when nothing was typed', () => {
    const body = toCreateBody(placed, now);
    expect(CreateMissionBody.safeParse(body).success).toBe(true);
    expect(body.name).toBe('מסע 23/12 18:00');
  });

  it('needs both points', () => {
    expect(() => toCreateBody(emptyForm)).toThrow();
  });
});

describe('coordinates', () => {
  it('parses a typed latitude and longitude, or nothing', () => {
    expect(parseLatLng('31.7835', '35.1335')).toEqual([35.1335, 31.7835]);
    expect(parseLatLng('91', '35')).toBeNull();
    expect(parseLatLng('', '35')).toBeNull();
    expect(parseLatLng('x', '35')).toBeNull();
  });

  it('shows five decimals at most', () => {
    expect(formatCoordinate(31.78351234)).toBe('31.78351');
    expect(formatCoordinate(35)).toBe('35');
  });
});

describe('hasUnsavedChanges', () => {
  it('is false for an untouched screen', () => {
    expect(hasUnsavedChanges(emptyForm, null, '')).toBe(false);
  });

  it('is true once anything was filled or chosen', () => {
    expect(hasUnsavedChanges({ ...emptyForm, personName: 'נועם' }, null, '')).toBe(true);
    expect(hasUnsavedChanges({ ...emptyForm, lkp: [35, 31] }, null, '')).toBe(true);
    expect(hasUnsavedChanges(emptyForm, new File(['x'], 'a.jpg'), '')).toBe(true);
    expect(hasUnsavedChanges(emptyForm, null, 'commander')).toBe(true);
  });
});
