import { MISSION_PROFILE_FIELDS, SUGGESTED_PROFILE_FIELDS } from '@trace/domain';
import { TimelineEvent } from '@trace/schemas';

const KNOWN_FIELDS: Record<string, readonly string[]> = {
  'mission.profile_changed': MISSION_PROFILE_FIELDS,
  'mission.profile_suggested': SUGGESTED_PROFILE_FIELDS,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Events recorded before a profile field was removed (the missing person's `experience`, #941) still name it in their
 * `fields`. The retired names are dropped; an event that named nothing else is left with no change to show.
 */
function withoutRetiredFields(event: Record<string, unknown>): Record<string, unknown> {
  const known = typeof event.type === 'string' ? KNOWN_FIELDS[event.type] : undefined;
  const details = event.details;
  if (!known || !isRecord(details) || !Array.isArray(details.fields)) return event;
  return { ...event, details: { ...details, fields: details.fields.filter((field) => known.includes(String(field))) } };
}

/**
 * Reads a stored event for the Timeline. An event that is still not valid is skipped (null), so one bad row never
 * takes down the whole Timeline.
 */
export function readStoredEvent(event: Record<string, unknown>): TimelineEvent | null {
  const parsed = TimelineEvent.safeParse(withoutRetiredFields(event));
  return parsed.success ? parsed.data : null;
}
