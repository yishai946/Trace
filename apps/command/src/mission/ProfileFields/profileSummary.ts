import {
  EXPERIENCE_LABELS,
  MOBILITY_LABELS,
  TERRAIN_TYPE_LABELS,
  TRAVEL_DIRECTION_LABELS,
  lpbCategory,
  type MissionProfileValues,
} from '@trace/domain';

/** The saved profile in one line for the mission details: what is set, and "unknown" for a missing category. */
export function profileSummary(profile: MissionProfileValues): string {
  const category = profile.lpbCategory ? lpbCategory(profile.lpbCategory) : undefined;
  const parts = [
    category?.nameHe ?? 'הקטגוריה לא ידועה',
    profile.terrainType && TERRAIN_TYPE_LABELS[profile.terrainType],
    profile.experience && EXPERIENCE_LABELS[profile.experience],
    profile.mobility && `ניידות ${MOBILITY_LABELS[profile.mobility]}`,
    profile.destination && `יעד: ${profile.destination}`,
    profile.travelDirection && `כיוון: ${TRAVEL_DIRECTION_LABELS[profile.travelDirection]}`,
  ];
  return parts.filter(Boolean).join(' · ');
}
