import type { LandCoverClass } from '../lpb/terrainWeights';
import { SEARCHER_SKILL_LABELS, type FitnessLevel, type SarExperience, type SearcherSkill } from '../searcherProfile';

/*
 * How well a searcher's profile (UC-F18) suits a search area (UC-C26). A recommendation in words for the commander, who
 * assigns; Trace never assigns on its own. The rules and weights are ours (the spec leaves them to the implementation):
 * each rule that applies adds or takes points and names its reason, and the reasons with the most weight are shown.
 */

/** The parts of a profile the rules read. */
export interface FitProfile {
  fitness: FitnessLevel | null;
  experience: SarExperience | null;
  skills: readonly SearcherSkill[];
}

/** How likely the area is to hold the missing person, against the other areas of the mission. */
export type PoaTier = 'high' | 'normal' | 'low';

/** What is known about an area; a part is null where its data is missing. */
export interface AreaTraits {
  /** Steepness of the ground: the mean over the area and the steepest point sampled. */
  slope: { meanDeg: number; maxDeg: number } | null;
  /** The land cover most of the area has. */
  landCover: LandCoverClass | null;
  poa: PoaTier | null;
  /** Searchers with first aid who are already assigned to the area. */
  firstAiders: number;
}

export type FitLevel = 'good' | 'neutral' | 'poor';
/** The data the advice lacks, said to the commander. */
export type MissingData = 'terrain' | 'probability';

export interface SearcherFit {
  /** The sum of the rules that applied; higher is a better match. */
  score: number;
  level: FitLevel;
  /** Why, most weighty first, each a short Hebrew phrase; empty when no rule applied. */
  reasons: string[];
  missing: MissingData[];
}

/** From this mean steepness, or this steepest point, the ground is steep for walking. */
export const STEEP_MEAN_DEG = 15;
export const STEEP_MAX_DEG = 30;
/** Up to this mean steepness, with no steep spot, the ground is gentle. */
export const GENTLE_MEAN_DEG = 8;
export const GENTLE_MAX_DEG = 20;
/** An area holding at least this share of the highest POA is high; below the low share it is low. */
export const POA_HIGH_SHARE = 0.5;
export const POA_LOW_SHARE = 0.15;
/** A score from this on is a good match, and at or below the negative of it a poor one. */
export const GOOD_FIT_SCORE = 2;

const OPEN_COVER: readonly LandCoverClass[] = ['grass', 'crop', 'bare', 'shrub'];
const OPEN_GROUND_SKILLS: readonly SearcherSkill[] = ['drone', 'riding', 'off_road_vehicle'];

interface Rule {
  points: number;
  reason: string;
}

/** The POA tier of an area from its probability and the highest probability among the mission's areas. */
export function poaTierOf(poa: number, highest: number): PoaTier | null {
  if (!(highest > 0)) return null;
  if (poa >= highest * POA_HIGH_SHARE) return 'high';
  return poa < highest * POA_LOW_SHARE ? 'low' : 'normal';
}

export function steepnessOf(slope: AreaTraits['slope']): 'steep' | 'gentle' | 'moderate' | null {
  if (!slope) return null;
  if (slope.meanDeg >= STEEP_MEAN_DEG || slope.maxDeg >= STEEP_MAX_DEG) return 'steep';
  return slope.meanDeg <= GENTLE_MEAN_DEG && slope.maxDeg < GENTLE_MAX_DEG ? 'gentle' : 'moderate';
}

function terrainRules(profile: FitProfile, area: AreaTraits): Rule[] {
  const rules: Rule[] = [];
  const steepness = steepnessOf(area.slope);
  if (steepness === 'steep') {
    if (profile.fitness === 'high') rules.push({ points: 2, reason: 'שטח תלול, כושר גבוה' });
    if (profile.fitness === 'low') rules.push({ points: -2, reason: 'שטח תלול, כושר נמוך' });
    if (profile.skills.includes('climbing')) rules.push({ points: 2, reason: 'שטח תלול, מיומנות טיפוס' });
  }
  if (steepness === 'gentle' && profile.fitness === 'low') {
    rules.push({ points: 1, reason: 'שטח מתון, מתאים לכושר נמוך' });
  }
  if (area.landCover && OPEN_COVER.includes(area.landCover)) {
    const skill = OPEN_GROUND_SKILLS.find((candidate) => profile.skills.includes(candidate));
    if (skill) rules.push({ points: 1, reason: `שטח פתוח, ${SEARCHER_SKILL_LABELS[skill]}` });
  }
  if (area.landCover === 'tree' && profile.skills.includes('navigation')) {
    rules.push({ points: 1, reason: 'שטח עצים, מיומנות ניווט' });
  }
  return rules;
}

function probabilityRules(profile: FitProfile, area: AreaTraits): Rule[] {
  if (area.poa !== 'high') return [];
  const rules: Rule[] = [];
  if (profile.skills.includes('search_dog')) rules.push({ points: 2, reason: 'POA גבוה, כלב חיפוש' });
  if (profile.skills.includes('tracker')) rules.push({ points: 2, reason: 'POA גבוה, גשש' });
  if (profile.experience === 'rescue_unit') rules.push({ points: 2, reason: 'POA גבוה, חבר ביחידת חילוץ' });
  if (profile.experience === 'some') rules.push({ points: 1, reason: 'POA גבוה, יש ניסיון' });
  return rules;
}

function firstAidRules(profile: FitProfile, area: AreaTraits): Rule[] {
  if (!profile.skills.includes('first_aid')) return [];
  return area.firstAiders === 0
    ? [{ points: 1, reason: 'אין עדיין עזרה ראשונה באזור' }]
    : [{ points: -1, reason: 'כבר יש באזור עזרה ראשונה' }];
}

/**
 * The fit of one searcher to one area, or null when the searcher filled in no profile: then there is no score and the
 * assignment is manual. Missing terrain or probability only removes the rules that need it, and is named in `missing`.
 */
export function searcherFit(profile: FitProfile | null, area: AreaTraits): SearcherFit | null {
  if (!profile) return null;
  const rules = [...terrainRules(profile, area), ...probabilityRules(profile, area), ...firstAidRules(profile, area)];
  const score = rules.reduce((sum, rule) => sum + rule.points, 0);
  const missing: MissingData[] = [];
  if (!area.slope && !area.landCover) missing.push('terrain');
  if (!area.poa) missing.push('probability');
  let level: FitLevel = 'neutral';
  if (score >= GOOD_FIT_SCORE) level = 'good';
  else if (score <= -GOOD_FIT_SCORE) level = 'poor';
  const reasons = [...rules].sort((a, b) => Math.abs(b.points) - Math.abs(a.points)).map((rule) => rule.reason);
  return { score, level, reasons, missing };
}

const MISSING_TEXT: Record<MissingData, string> = {
  terrain: 'אין נתוני שטח',
  probability: 'אין מפת הסתברות',
};

/** What the advice lacks, in a sentence, or an empty string when nothing is missing. */
export function missingDataText(missing: readonly MissingData[]): string {
  return missing.map((part) => MISSING_TEXT[part]).join(', ');
}
