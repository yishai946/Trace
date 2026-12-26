import { lpbCategory } from '../lpb';

/** The behavioural profile of the missing person (UC-C21), in form order. */
export const MISSION_PROFILE_FIELDS = [
  'lpbCategory',
  'terrainType',
  'experience',
  'mobility',
  'destination',
  'travelDirection',
] as const;
export type MissionProfileField = (typeof MISSION_PROFILE_FIELDS)[number];

/**
 * The ground the book separates its tables by: climate (temperate, dry, urban) and, for the first two, mountain or
 * flat. The ids are ours; mapping them to the tables is the calculation's job.
 */
export const TERRAIN_TYPES = ['temperate-mountain', 'temperate-flat', 'dry-mountain', 'dry-flat', 'urban'] as const;
export type TerrainType = (typeof TERRAIN_TYPES)[number];
export const TERRAIN_TYPE_LABELS: Record<TerrainType, string> = {
  'temperate-mountain': 'אקלים ממוזג, הררי',
  'temperate-flat': 'אקלים ממוזג, מישורי',
  'dry-mountain': 'אקלים יבש, הררי',
  'dry-flat': 'אקלים יבש, מישורי',
  urban: 'עירוני',
};

/** How experienced the person is in the field. A profile field only: it does not enter the V1 calculation. */
export const EXPERIENCE_LEVELS = ['none', 'some', 'experienced'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  none: 'ללא ניסיון',
  some: 'ניסיון בסיסי',
  experienced: 'מנוסה',
};

export const MOBILITY_LEVELS = ['full', 'limited', 'very-limited'] as const;
export type MobilityLevel = (typeof MOBILITY_LEVELS)[number];
export const MOBILITY_LABELS: Record<MobilityLevel, string> = {
  full: 'מלאה',
  limited: 'מוגבלת',
  'very-limited': 'מוגבלת מאוד',
};

/** The direction the person is known to have walked in, as a compass point. */
export const TRAVEL_DIRECTIONS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type TravelDirection = (typeof TRAVEL_DIRECTIONS)[number];
export const TRAVEL_DIRECTION_LABELS: Record<TravelDirection, string> = {
  n: 'צפון',
  ne: 'צפון־מזרח',
  e: 'מזרח',
  se: 'דרום־מזרח',
  s: 'דרום',
  sw: 'דרום־מערב',
  w: 'מערב',
  nw: 'צפון־מערב',
};

export const MAX_DESTINATION_LENGTH = 200;

/** The profile as stored. Every value is optional: null is "not set" and, for the category, "unknown". */
export interface MissionProfileValues {
  lpbCategory: string | null;
  terrainType: TerrainType | null;
  experience: ExperienceLevel | null;
  mobility: MobilityLevel | null;
  destination: string | null;
  travelDirection: TravelDirection | null;
}

export const MISSION_PROFILE_FIELD_LABELS: Record<MissionProfileField, string> = {
  lpbCategory: 'קטגוריה',
  terrainType: 'סוג שטח',
  experience: 'ניסיון',
  mobility: 'ניידות',
  destination: 'יעד ידוע',
  travelDirection: 'כיוון הליכה',
};

/** Whether the profile names a category of the book: without one the system has no recommendation. */
export function hasLpbCategory(id: string | null): boolean {
  return id !== null && lpbCategory(id) !== undefined;
}

/** The fields whose value changed, in MISSION_PROFILE_FIELDS order. */
export function changedProfileFields(before: MissionProfileValues, after: MissionProfileValues): MissionProfileField[] {
  return MISSION_PROFILE_FIELDS.filter((field) => before[field] !== after[field]);
}

/** The profile fields a suggestion can fill (UC-C22). */
export const SUGGESTED_PROFILE_FIELDS = ['lpbCategory', 'terrainType', 'mobility'] as const;
export type SuggestedProfileField = (typeof SUGGESTED_PROFILE_FIELDS)[number];

/** The values a save took from the suggestion, by field. */
export type AdoptedProfileValues = {
  [Field in SuggestedProfileField]?: NonNullable<MissionProfileValues[Field]>;
};

const fieldList = (fields: readonly MissionProfileField[]) =>
  fields.map((field) => MISSION_PROFILE_FIELD_LABELS[field]).join(', ');

const labelIn = (labels: Record<string, string>, value: string) =>
  Object.entries(labels).find(([id]) => id === value)?.[1] ?? value;

/** The Hebrew name of a value a suggestion can fill. */
export function suggestedValueLabel(field: SuggestedProfileField, value: string): string {
  if (field === 'lpbCategory') return lpbCategory(value)?.nameHe ?? value;
  return labelIn(field === 'terrainType' ? TERRAIN_TYPE_LABELS : MOBILITY_LABELS, value);
}

/** How asking for a suggestion reads on the Timeline. */
export function profileSuggestedText(fields: readonly SuggestedProfileField[]): string {
  return `התבקשה הצעת פרופיל מהתיאור: ${fieldList(fields)}`;
}

/** How a profile change reads on the Timeline: "הפרופיל ההתנהגותי עודכן: קטגוריה, ניידות", with what was adopted. */
export function profileChangesText(fields: readonly MissionProfileField[], adopted: AdoptedProfileValues = {}): string {
  const labels = fieldList(fields);
  const changed = labels ? `הפרופיל ההתנהגותי עודכן: ${labels}` : 'הפרופיל ההתנהגותי עודכן';
  const taken = SUGGESTED_PROFILE_FIELDS.flatMap((field) => {
    const value = adopted[field];
    return value ? [`${MISSION_PROFILE_FIELD_LABELS[field]}: ${suggestedValueLabel(field, value)}`] : [];
  });
  return taken.length ? `${changed}. אומץ מההצעה: ${taken.join(', ')}` : changed;
}

/** A profile with nothing set: the category is unknown, so no recommendation is made. */
export const EMPTY_MISSION_PROFILE: MissionProfileValues = {
  lpbCategory: null,
  terrainType: null,
  experience: null,
  mobility: null,
  destination: null,
  travelDirection: null,
};
