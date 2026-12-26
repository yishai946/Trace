import {
  canEditMissionDetails,
  hasEnoughText,
  hasLpbCategory,
  MOBILITY_LEVELS,
  SUGGESTED_PROFILE_FIELDS,
  redactContacts,
  redactName,
  TERRAIN_TYPES,
  type SuggestionOption,
} from '@trace/domain';
import type { Mission, ProfileSuggestion } from '@trace/schemas';
import type { Actor } from '../../auth/auth.plugin';
import { AppError, missionEnded } from '../../errors';
import { logAndReport } from '../../monitoring';
import { getMission } from '../missions/missions.read';
import type { ServiceDeps } from '../serviceDeps';
import { recordSuggestion } from './profileSuggestion.record';
import { SuggestionProviderError, type RawSuggestion } from './provider';

const NOT_ENOUGH: ProfileSuggestion = { enoughInformation: false, lpbCategory: [], terrainType: [], mobility: [] };

/** The commander is told, and the manual way carries on. */
const unavailable = (message: string) => new AppError(503, 'SERVICE_UNAVAILABLE', message);

/** Only values of the list, each once with its highest probability, most likely first, at most three, within 0 and 1. */
function cleaned<T extends string>(options: readonly SuggestionOption[], isValid: (value: string) => value is T) {
  const best = new Map<T, number>();
  for (const { value, probability } of options) {
    if (!Number.isFinite(probability) || !isValid(value)) continue;
    best.set(value, Math.max(best.get(value) ?? 0, Math.min(1, Math.max(0, probability))));
  }
  return [...best]
    .map(([value, probability]) => ({ value, probability }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 3);
}

const isOneOf =
  <T extends string>(list: readonly T[]) =>
  (value: string): value is T =>
    list.some((item) => item === value);

const isCategory = (value: string): value is string => hasLpbCategory(value);

/** What the provider said, checked against the lists. Nothing usable means there was not enough to go on. */
export function toSuggestion(raw: RawSuggestion): ProfileSuggestion {
  const suggestion = {
    enoughInformation: true,
    lpbCategory: cleaned(raw.lpbCategory, isCategory),
    terrainType: cleaned(raw.terrainType, isOneOf(TERRAIN_TYPES)),
    mobility: cleaned(raw.mobility, isOneOf(MOBILITY_LEVELS)),
  };
  const nothing = !suggestion.lpbCategory.length && !suggestion.terrainType.length && !suggestion.mobility.length;
  return nothing ? NOT_ENOUGH : suggestion;
}

/** The text to read: what the commander wrote, or else the saved description and extra information. */
const textOf = (mission: Mission, text: string | null) =>
  text ?? [mission.missingPerson.description, mission.missingPerson.additionalInfo].filter(Boolean).join('\n');

/**
 * Suggests a profile from the case description (UC-C22). No profile is saved: the commander adopts values one by one,
 * and the Timeline records that a suggestion was made.
 * The missing person's name is removed from the text, and only the text and the age are sent. Too little text is
 * answered without calling the service; a provider that is missing, down or slow gives 503.
 */
export async function suggestProfile(
  deps: ServiceDeps,
  input: { missionId: string; actor: Actor; text: string | null },
): Promise<ProfileSuggestion> {
  const mission = await getMission(deps.db, input.missionId);
  if (!canEditMissionDetails(mission.status)) throw missionEnded('An ended mission gets no suggestion');
  const text = redactContacts(redactName(textOf(mission, input.text), mission.missingPerson.name));
  if (!hasEnoughText(text)) return NOT_ENOUGH;
  if (!deps.profileSuggestions) throw unavailable('The suggestion service is not set up');
  try {
    const raw = await deps.profileSuggestions.suggest({ text: text.trim(), age: mission.missingPerson.age });
    const suggestion = toSuggestion(raw);
    const fields = SUGGESTED_PROFILE_FIELDS.filter((field) => suggestion[field].length > 0);
    if (fields.length > 0) await recordSuggestion(deps, { mission, actor: input.actor, fields });
    return suggestion;
  } catch (error) {
    if (!(error instanceof SuggestionProviderError)) throw error;
    logAndReport(deps.log, error, {
      source: 'profileSuggestion',
      message: 'The profile suggestion failed',
      fields: { missionId: input.missionId },
    });
    throw unavailable('The suggestion service is not available now. Fill the profile by hand.');
  }
}
