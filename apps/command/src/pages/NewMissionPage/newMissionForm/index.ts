import type { LngLat } from '@trace/geo';
import { isIsraelDateTimeInFuture, israelDateTimeOf, israelDateTimeToIso } from '@trace/domain';
import type { CreateMissionBody } from '@trace/schemas';
import {
  AGE_MESSAGE,
  ageError,
  emptyProfileFields,
  toMissingPerson,
  type ProfileFormFields,
} from '../../../mission/missingPersonForm';

/** What the admin typed on the new-mission screen, as the inputs hold it. */
export interface NewMissionForm extends ProfileFormFields {
  personName: string;
  age: string;
  /** Not asked on this screen (the time of the last sighting stands in for it); kept empty for the API's shape. */
  disappearedAt: string;
  description: string;
  additionalInfo: string;
  lkp: LngLat | null;
  /** `YYYY-MM-DDTHH:mm` in Israel: when the missing person was at the LKP. */
  lkpObservedAt: string;
  rally: LngLat | null;
}

export const emptyForm: NewMissionForm = {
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

export const MESSAGES = {
  age: AGE_MESSAGE,
  lkpObservedAtFuture: 'זמן הנראה לאחרונה לא יכול להיות בעתיד.',
} as const;

/** The three steps of the screen, in the order they are done. */
export const STEP_NAMES = ['מיקום', 'הנעדר', 'פתיחה'] as const;

/** What stops the mission from opening, by the name the footer shows (UC-C02): the points, the time and the commander. */
export function missingItems(form: NewMissionForm, commanderId: string, now = new Date()): string[] {
  const missing: string[] = [];
  if (!form.lkp) missing.push('נקודת נראה לאחרונה');
  else if (!form.lkpObservedAt) missing.push('שעת הנראה לאחרונה');
  else if (isIsraelDateTimeInFuture(form.lkpObservedAt, now)) missing.push('שעת הנראה לאחרונה (לא בעתיד)');
  if (!form.rally) missing.push('נקודת כינוס');
  if (!commanderId) missing.push('מנהל מסע');
  return missing;
}

/** What stops the first step from being finished: the part of `missingItems` that is not the commander. */
export const locationMissing = (form: NewMissionForm, now = new Date()) => missingItems(form, 'chosen', now);

/** Whether anything about the missing person or the profile was filled, so the second step has more than "skip". */
export const hasPersonDetails = (form: NewMissionForm, photo: File | null) =>
  Boolean(
    form.personName.trim() ||
    form.age.trim() ||
    form.description.trim() ||
    form.additionalInfo.trim() ||
    form.lpbCategory ||
    photo,
  );

/** Whether leaving the screen would lose anything: a field, a point, the photo or the chosen commander. */
export function hasUnsavedChanges(form: NewMissionForm, photo: File | null, commanderId: string): boolean {
  const filled = new Map<string, unknown>(Object.entries(form));
  return (
    photo !== null || commanderId !== '' || Object.entries(emptyForm).some(([k, empty]) => filled.get(k) !== empty)
  );
}

/** The name of a mission opened without the missing person's name: "מסע 27/12 21:30". */
export function defaultMissionName(now = new Date()): string {
  const [date = '', time = ''] = israelDateTimeOf(now).split('T');
  const [, month = '', day = ''] = date.split('-');
  return `מסע ${day}/${month} ${time}`;
}

/** The mission's name: the missing person's, or else one made from the date and time. */
export const missionName = (form: Pick<NewMissionForm, 'personName'>, now = new Date()) =>
  form.personName.trim() || defaultMissionName(now);

/** The age message while the age typed is not a whole number 0–130. */
export const formAgeError = (form: Pick<NewMissionForm, 'age'>) => ageError(form.age);

/** The API request for a form with its points and time. Call `missingItems` first. */
export function toCreateBody(form: NewMissionForm, now = new Date()): CreateMissionBody {
  if (!form.rally || !form.lkp) throw new Error('A mission needs a rally point and an LKP');
  return {
    name: missionName(form, now),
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
