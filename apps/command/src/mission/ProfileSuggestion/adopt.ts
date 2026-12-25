import { lpbCategory, MOBILITY_LABELS, TERRAIN_TYPE_LABELS } from '@trace/domain';
import type { ProfileSuggestion } from '@trace/schemas';
import type { ProfileFormFields } from '../missingPersonForm';

export type SuggestedField = 'lpbCategory' | 'terrainType' | 'mobility';

export const SUGGESTED_FIELDS: { field: SuggestedField; label: string }[] = [
  { field: 'lpbCategory', label: 'קטגוריה' },
  { field: 'terrainType', label: 'סוג שטח' },
  { field: 'mobility', label: 'ניידות' },
];

const labelIn = (labels: Record<string, string>, value: string) =>
  Object.entries(labels).find(([id]) => id === value)?.[1] ?? value;

/** The Hebrew name of a suggested value. */
export function valueLabel(field: SuggestedField, value: string): string {
  if (field === 'lpbCategory') return lpbCategory(value)?.nameHe ?? value;
  return labelIn(field === 'terrainType' ? TERRAIN_TYPE_LABELS : MOBILITY_LABELS, value);
}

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
