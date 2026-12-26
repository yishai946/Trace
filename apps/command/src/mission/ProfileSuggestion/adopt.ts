import {
  MISSION_PROFILE_FIELD_LABELS,
  SUGGESTED_PROFILE_FIELDS,
  suggestedValueLabel,
  type SuggestedProfileField,
} from '@trace/domain';
import type { ProfileSuggestion } from '@trace/schemas';
import type { ProfileFormFields } from '../missingPersonForm';

export type SuggestedField = SuggestedProfileField;

export const SUGGESTED_FIELDS = SUGGESTED_PROFILE_FIELDS.map((field) => ({
  field,
  label: MISSION_PROFILE_FIELD_LABELS[field],
}));

export const valueLabel = suggestedValueLabel;

/** The form change for adopting one value. */
export const adoptValue = (field: SuggestedField, value: string): Partial<ProfileFormFields> => ({ [field]: value });

/** The form change for adopting the best value of every field that has one. */
export function adoptAll(suggestion: ProfileSuggestion): Partial<ProfileFormFields> {
  const changes: Partial<ProfileFormFields> = {};
  for (const { field } of SUGGESTED_FIELDS) {
    const best = suggestion[field][0];
    if (best) changes[field] = best.value;
  }
  return changes;
}
