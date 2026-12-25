import { FITNESS_LABELS, SAR_EXPERIENCE_LABELS, SEARCHER_SKILL_LABELS, isSearcherProfileEmpty } from '@trace/domain';
import type { SearcherFieldProfile } from '@trace/schemas';

/** What shows for a searcher who filled in nothing. */
export const NO_PROFILE = 'אין פרופיל';
/** What shows when only the equipment, the links or the note were filled in. */
export const NO_FITNESS_OR_SKILLS = 'ללא כושר, ניסיון ומיומנויות';

/** The skills shown before the rest are counted. */
const SKILLS_SHOWN = 2;

/**
 * The profile in one line for a list row (UC-C26): fitness, experience and the first skills, in the words of the Field
 * form. `NO_PROFILE` when nothing was filled in.
 */
export function profileBrief(profile: SearcherFieldProfile | null | undefined): string {
  if (!profile || isSearcherProfileEmpty(profile)) return NO_PROFILE;
  const skills = profile.skills.map((skill) => SEARCHER_SKILL_LABELS[skill]);
  const more = skills.length - SKILLS_SHOWN;
  const parts = [
    profile.fitness && `כושר ${FITNESS_LABELS[profile.fitness]}`,
    profile.experience && profile.experience !== 'none' && SAR_EXPERIENCE_LABELS[profile.experience],
    skills.length > 0 && [...skills.slice(0, SKILLS_SHOWN), ...(more > 0 ? [`ועוד ${more}`] : [])].join(', '),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : NO_FITNESS_OR_SKILLS;
}
