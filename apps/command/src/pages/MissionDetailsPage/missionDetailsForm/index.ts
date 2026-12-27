import { isIsraelDateTimeInFuture, israelDateTimeOf, SUGGESTED_PROFILE_FIELDS } from '@trace/domain';
import type { Mission, UpdateMissionDetailsBody } from '@trace/schemas';
import { ApiRequestError } from '../../../api';
import {
  AGE_MESSAGE,
  ageError,
  DISAPPEARED_AT_FUTURE_MESSAGE,
  DISAPPEARED_AT_HALF_MESSAGE,
  isHalfFilled,
  profileFields,
  toMissingPerson,
  type ProfileFormFields,
} from '../../../mission/missingPersonForm';

/** What the commander edits on the mission details screen, as the inputs hold it. */
export interface MissionDetailsForm extends ProfileFormFields {
  name: string;
  personName: string;
  age: string;
  /** `YYYY-MM-DDTHH:mm` in the commander's time zone, or empty. */
  disappearedAt: string;
  description: string;
  additionalInfo: string;
  /** The values taken from a profile suggestion (UC-C22); it counts only while the field still holds it. */
  adopted?: Partial<ProfileFormFields>;
}

export type DetailsErrors = Partial<Record<'name' | 'age' | 'disappearedAt', string>>;

export const DETAILS_MESSAGES = {
  name: 'חסר שם או מזהה למסע.',
  age: AGE_MESSAGE,
  disappearedAt: DISAPPEARED_AT_FUTURE_MESSAGE,
  disappearedAtHalf: DISAPPEARED_AT_HALF_MESSAGE,
} as const;

export const PHOTO_SAVE_FAILED = 'הפרטים נשמרו, אבל התמונה לא נשמרה. נסו שוב.';

/** An ISO time as a datetime-local value in the commander's time zone: `YYYY-MM-DDTHH:mm`. Empty for null. */
export function toLocalInput(iso: string | null): string {
  return iso ? israelDateTimeOf(new Date(iso)) : '';
}

/** The form filled with the mission as saved. Missing values are empty. */
export function fromMission(mission: Mission): MissionDetailsForm {
  const { missingPerson } = mission;
  return {
    name: mission.name,
    personName: missingPerson.name ?? '',
    age: missingPerson.age === null ? '' : String(missingPerson.age),
    disappearedAt: toLocalInput(missingPerson.disappearedAt),
    description: missingPerson.description ?? '',
    additionalInfo: missingPerson.additionalInfo ?? '',
    ...profileFields(missingPerson.profile),
  };
}

/** The fields to fix before saving: a mission name, a whole age 0–130 and a disappearance time that has passed. */
export function validate(form: MissionDetailsForm, now = new Date()): DetailsErrors {
  const errors: DetailsErrors = {};
  if (!form.name.trim()) errors.name = DETAILS_MESSAGES.name;
  const age = ageError(form.age);
  if (age) errors.age = age;
  if (isHalfFilled(form.disappearedAt)) errors.disappearedAt = DETAILS_MESSAGES.disappearedAtHalf;
  else if (isIsraelDateTimeInFuture(form.disappearedAt, now)) errors.disappearedAt = DETAILS_MESSAGES.disappearedAt;
  return errors;
}

/** The API request for a valid form. Blank text becomes null. */
export function toUpdateBody(form: MissionDetailsForm, notifySearchers: boolean): UpdateMissionDetailsBody {
  const fromSuggestion = SUGGESTED_PROFILE_FIELDS.filter((field) => form.adopted?.[field] === form[field]);
  const body = { name: form.name.trim(), missingPerson: toMissingPerson(form), notifySearchers };
  return fromSuggestion.length ? { ...body, fromSuggestion } : body;
}

const normalise = (form: MissionDetailsForm): MissionDetailsForm => ({
  name: form.name.trim(),
  personName: form.personName.trim(),
  age: form.age.trim(),
  disappearedAt: form.disappearedAt,
  description: form.description.trim(),
  additionalInfo: form.additionalInfo.trim(),
  lpbCategory: form.lpbCategory,
  terrainType: form.terrainType,
  mobility: form.mobility,
  destination: form.destination.trim(),
  destinationPosition: form.destinationPosition,
  travelDirection: form.travelDirection,
});

/** Whether the form differs from the mission as saved (trimmed text compared). */
export function isChanged(form: MissionDetailsForm, mission: Mission): boolean {
  return JSON.stringify(normalise(form)) !== JSON.stringify(normalise(fromMission(mission)));
}

const SAVE_ERRORS: Record<string, string> = {
  NETWORK_ERROR: 'אין חיבור לשרת. השינויים לא נשמרו.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לשמור שינויים.',
  VALIDATION_ERROR: 'הפרטים אינם תקינים. בדקו את השדות ונסו שוב.',
  FORBIDDEN: 'המסע לא זמין לשינוי. רעננו את המסך.',
  NOT_FOUND: 'המסע לא זמין לשינוי. רעננו את המסך.',
};

/** A Hebrew message for a failed save. */
export function saveErrorMessage(error: unknown): string {
  const known = error instanceof ApiRequestError ? SAVE_ERRORS[error.code] : undefined;
  return known ?? 'השינויים לא נשמרו. נסו שוב.';
}
