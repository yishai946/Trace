import { MOBILITY_LEVELS, TERRAIN_TYPES, TRAVEL_DIRECTIONS, hasLpbCategory, israelDateTimeToIso } from '@trace/domain';
import type { MissionProfile, UpdateMissionDetailsBody } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { choose } from '../../choose';

/** The behavioural profile as the inputs hold it (UC-C21): the chosen id, or empty for "not set". */
export interface ProfileFormFields {
  lpbCategory: string;
  terrainType: string;
  mobility: string;
  destination: string;
  /** Where the known destination is; null when not set (#945). */
  destinationPosition: LngLat | null;
  travelDirection: string;
}

export const emptyProfileFields: ProfileFormFields = {
  lpbCategory: '',
  terrainType: '',
  mobility: '',
  destination: '',
  destinationPosition: null,
  travelDirection: '',
};

/** The profile fields filled with a mission's profile. */
export function profileFields(profile: MissionProfile): ProfileFormFields {
  return {
    lpbCategory: profile.lpbCategory ?? '',
    terrainType: profile.terrainType ?? '',
    mobility: profile.mobility ?? '',
    destination: profile.destination ?? '',
    destinationPosition: profile.destinationPosition,
    travelDirection: profile.travelDirection ?? '',
  };
}

/** Whether the profile names a category: without one the system cannot recommend where to search (UC-C21). */
export const hasCategory = (form: Pick<ProfileFormFields, 'lpbCategory'>) => hasLpbCategory(form.lpbCategory || null);

/** The API's profile for the inputs. Blank text and a choice that is not in its list become null. */
export function toProfile(form: ProfileFormFields): UpdateMissionDetailsBody['missingPerson']['profile'] {
  return {
    lpbCategory: hasCategory(form) ? form.lpbCategory : null,
    terrainType: choose(TERRAIN_TYPES, form.terrainType, null),
    mobility: choose(MOBILITY_LEVELS, form.mobility, null),
    destination: form.destination.trim() || null,
    destinationPosition: form.destinationPosition,
    travelDirection: choose(TRAVEL_DIRECTIONS, form.travelDirection, null),
  };
}

/** The missing-person fields both mission forms hold, as the inputs hold them. */
export interface MissingPersonFields extends ProfileFormFields {
  personName: string;
  age: string;
  /** `YYYY-MM-DDTHH:mm` from a datetime-local input, in the commander's time zone. Empty when unknown. */
  disappearedAt: string;
  description: string;
  additionalInfo: string;
}

export const MAX_AGE = 130;
export const AGE_MESSAGE = 'גיל במספרים שלמים, 0 עד 130.';
export const DISAPPEARED_AT_FUTURE_MESSAGE = 'זמן ההיעלמות לא יכול להיות בעתיד.';

/** The age message when a typed age is not a whole number 0–130; an empty age is fine. */
export function ageError(age: string): string | undefined {
  const text = age.trim();
  return text && !(/^\d+$/.test(text) && Number(text) <= MAX_AGE) ? AGE_MESSAGE : undefined;
}

export const DISAPPEARED_AT_HALF_MESSAGE = 'חסרים תאריך או שעה. מלאו את שניהם, או מחקו את שניהם.';

/** Whether only the date or only the time of a `keepHalf` DateTimeField is filled. */
export const isHalfFilled = (value: string) => value.startsWith('T') || value.endsWith('T');

/** The API's missing person for a valid form. Blank text becomes null. */
export function toMissingPerson(form: MissingPersonFields): UpdateMissionDetailsBody['missingPerson'] {
  const text = (value: string) => value.trim() || null;
  return {
    name: text(form.personName),
    age: form.age.trim() ? Number(form.age) : null,
    disappearedAt: form.disappearedAt ? israelDateTimeToIso(form.disappearedAt) : null,
    description: text(form.description),
    additionalInfo: text(form.additionalInfo),
    profile: toProfile(form),
  };
}
