/*
 * The searcher's profile (UC-F18): what a searcher tells about themselves after joining, so the commander can assign
 * them to an area that suits them (UC-C26). Every field is optional; joining never waits for it.
 */

/** Physical fitness, as the searcher rates it. */
export const FITNESS_LEVELS = ['low', 'medium', 'high'] as const;
export type FitnessLevel = (typeof FITNESS_LEVELS)[number];

/** Search and rescue experience. */
export const SAR_EXPERIENCE_LEVELS = ['none', 'some', 'rescue_unit'] as const;
export type SarExperience = (typeof SAR_EXPERIENCE_LEVELS)[number];

export const SEARCHER_SKILLS = [
  'navigation',
  'first_aid',
  'tracker',
  'search_dog',
  'off_road_vehicle',
  'climbing',
  'drone',
  'riding',
] as const;
export type SearcherSkill = (typeof SEARCHER_SKILLS)[number];

export const SEARCHER_EQUIPMENT = ['flashlight', 'radio', 'first_aid_kit', 'gps'] as const;
export type SearcherEquipment = (typeof SEARCHER_EQUIPMENT)[number];

/** At most this many links (a unit page, a volunteer card). */
export const SEARCHER_PROFILE_LINKS_MAX = 3;
export const SEARCHER_PROFILE_LINK_MAX = 300;
export const SEARCHER_ORGANIZATION_MAX = 80;
export const SEARCHER_PROFILE_NOTE_MAX = 500;

/** The Hebrew words the searcher and the commander see. */
export const FITNESS_LABELS: Record<FitnessLevel, string> = { low: 'נמוך', medium: 'בינוני', high: 'גבוה' };

export const SAR_EXPERIENCE_LABELS: Record<SarExperience, string> = {
  none: 'אין',
  some: 'מעט',
  rescue_unit: 'חבר ביחידת חילוץ',
};

export const SEARCHER_SKILL_LABELS: Record<SearcherSkill, string> = {
  navigation: 'ניווט',
  first_aid: 'עזרה ראשונה / חובש',
  tracker: 'גשש',
  search_dog: 'כלב חיפוש',
  off_road_vehicle: 'רכב שטח',
  climbing: 'טיפוס וסנפלינג',
  drone: 'רחפן',
  riding: 'רכיבה',
};

export const SEARCHER_EQUIPMENT_LABELS: Record<SearcherEquipment, string> = {
  flashlight: 'פנס',
  radio: 'מכשיר קשר',
  first_aid_kit: 'ערכת עזרה ראשונה',
  gps: 'GPS',
};

/** The parts of a profile that say whether anything was filled in. */
export interface SearcherProfileContent {
  fitness: FitnessLevel | null;
  experience: SarExperience | null;
  skills: readonly string[];
  equipment: readonly string[];
  organization: string | null;
  links: readonly string[];
  note: string | null;
}

/** Whether the searcher has told anything about themselves yet. */
export function isSearcherProfileEmpty(profile: SearcherProfileContent): boolean {
  return (
    profile.fitness === null &&
    profile.experience === null &&
    profile.skills.length === 0 &&
    profile.equipment.length === 0 &&
    !profile.organization &&
    profile.links.length === 0 &&
    !profile.note
  );
}

/** `https://`, a host without credentials, an optional port, then an optional path, query or fragment. */
const HTTPS_LINK = /^https:\/\/[a-z0-9.-]+(:\d{1,5})?([/?#]\S*)?$/i;

/** A link is shown to the commander as a link and never fetched, so only `https` is taken (UC-F18). */
export function isProfileLink(value: string): boolean {
  return value.length <= SEARCHER_PROFILE_LINK_MAX && HTTPS_LINK.test(value);
}

/**
 * How much walking a searcher takes in an automatic split of a polygon into routes (#604, UC-C27), relative to others:
 * a fit searcher gets a longer or steeper route. TBD in the spec; 1 when the searcher did not say.
 */
export const ROUTE_WEIGHT_BY_FITNESS: Record<FitnessLevel, number> = { low: 0.8, medium: 1, high: 1.25 };

export function routeWeightOf(fitness: FitnessLevel | null): number {
  return fitness === null ? 1 : ROUTE_WEIGHT_BY_FITNESS[fitness];
}
