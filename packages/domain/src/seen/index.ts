/**
 * What a commander marks as dealt with, kept on the server per commander so it follows them to another browser:
 * `seen` (a report or sighting they saw) and `sos_ack` (an SOS they acknowledged, UC-C14).
 */
export const SEEN_KINDS = ['seen', 'sos_ack'] as const;
export type SeenKind = (typeof SEEN_KINDS)[number];
