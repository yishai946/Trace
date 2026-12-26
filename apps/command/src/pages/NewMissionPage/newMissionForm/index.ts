import type { LngLat } from '@trace/geo';
import { isIsraelDateTimeInFuture, israelDateTimeToIso } from '@trace/domain';
import type { CreateMissionBody } from '@trace/schemas';
import {
  AGE_MESSAGE,
  ageError,
  DISAPPEARED_AT_FUTURE_MESSAGE,
  DISAPPEARED_AT_HALF_MESSAGE,
  emptyProfileFields,
  isHalfFilled,
  toMissingPerson,
  type ProfileFormFields,
} from '../../../mission/missingPersonForm';

/** What the commander typed on the new-mission screen, as the inputs hold it. */
export interface NewMissionForm extends ProfileFormFields {
  /** The mission's name when typed by hand; empty while it follows the missing person's name. */
  name: string;
  personName: string;
  age: string;
  /** `YYYY-MM-DDTHH:mm` from a datetime-local input, in the commander's time zone. Empty when unknown. */
  disappearedAt: string;
  description: string;
  additionalInfo: string;
  lkp: LngLat | null;
  /** `YYYY-MM-DDTHH:mm` from a datetime-local input: when the missing person was at the LKP. */
  lkpObservedAt: string;
  rally: LngLat | null;
}

export const emptyForm: NewMissionForm = {
  name: '',
  personName: '',
  age: '',
  disappearedAt: '',
  description: '',
  additionalInfo: '',
  ...emptyProfileFields,
  lkp: null,
  lkpObservedAt: '',
  rally: null,
};

export type FormErrors = Partial<
  Record<'personName' | 'age' | 'disappearedAt' | 'lkp' | 'lkpObservedAt' | 'rally', string>
>;

export const MESSAGES = {
  personName: 'חסר שם הנעדר. הוא גם שם המסע, ואפשר לשנות אותו בכותרת.',
  age: AGE_MESSAGE,
  disappearedAtFuture: DISAPPEARED_AT_FUTURE_MESSAGE,
  disappearedAtHalf: DISAPPEARED_AT_HALF_MESSAGE,
  lkp: 'חסר נראה לאחרונה — חובה לפני יצירת המסע.',
  lkpObservedAt: 'חסרים התאריך והשעה שבהם נראה לאחרונה.',
  lkpObservedAtFuture: 'זמן הנראה לאחרונה לא יכול להיות בעתיד.',
  rally: 'חסרה נקודת כינוס — חובה לפני יצירת המסע.',
} as const;

const FIELD_LABELS: [keyof FormErrors, string][] = [
  ['personName', 'שם הנעדר'],
  ['age', 'גיל'],
  ['disappearedAt', 'זמן היעלמות'],
  ['lkp', 'LKP'],
  ['lkpObservedAt', 'תאריך ושעה שבהם נראה'],
  ['rally', 'נקודת כינוס'],
];

/** One line, shown beside the create button, naming the fields to fix; null when there is nothing to fix. */
export function errorsSummary(errors: FormErrors): string | null {
  const labels = FIELD_LABELS.filter(([key]) => errors[key]).map(([, label]) => label);
  return labels.length > 0 ? `יש להשלים או לתקן: ${labels.join(', ')}.` : null;
}

/** The mission's name: the one typed in the title, or else the missing person's name. */
export const missionName = (form: Pick<NewMissionForm, 'name' | 'personName'>) =>
  form.name.trim() || form.personName.trim();

/** The fields to fix before the mission can be created (UC-C02): a name, the LKP with its time, the rally point. */
export function validate(form: NewMissionForm, now = new Date()): FormErrors {
  const errors: FormErrors = {};
  if (!missionName(form)) errors.personName = MESSAGES.personName;
  const age = ageError(form.age);
  if (age) errors.age = age;
  if (isHalfFilled(form.disappearedAt)) errors.disappearedAt = MESSAGES.disappearedAtHalf;
  else if (isIsraelDateTimeInFuture(form.disappearedAt, now)) errors.disappearedAt = MESSAGES.disappearedAtFuture;
  if (!form.lkp) errors.lkp = MESSAGES.lkp;
  else if (!form.lkpObservedAt) errors.lkpObservedAt = MESSAGES.lkpObservedAt;
  else if (isIsraelDateTimeInFuture(form.lkpObservedAt, now)) errors.lkpObservedAt = MESSAGES.lkpObservedAtFuture;
  if (!form.rally) errors.rally = MESSAGES.rally;
  return errors;
}

/** The API request for a valid form. Call `validate` first. */
export function toCreateBody(form: NewMissionForm): CreateMissionBody {
  if (!form.rally || !form.lkp) throw new Error('A mission needs a rally point and an LKP');
  return {
    name: missionName(form),
    missingPerson: toMissingPerson(form),
    rallyPoint: { type: 'Point', coordinates: form.rally },
    lkp: { position: { type: 'Point', coordinates: form.lkp }, observedAt: israelDateTimeToIso(form.lkpObservedAt) },
  };
}

/** Latitude and longitude typed by hand, or null unless both are numbers on the globe. */
export function parseLatLng(lat: string, lng: string): LngLat | null {
  if (!lat.trim() || !lng.trim()) return null;
  const latitude = Number(lat.trim());
  const longitude = Number(lng.trim());
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return [longitude, latitude];
}

/** A coordinate for the latitude and longitude fields: five decimals, about a metre. */
export const formatCoordinate = (value: number) => String(Number(value.toFixed(5)));
