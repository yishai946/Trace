import type { TimelineEventType } from '@trace/domain';

export type TimelineCategory =
  | 'search'
  | 'people'
  | 'messages'
  | 'reports'
  | 'sos'
  | 'coverage'
  | 'boundary'
  | 'contact'
  | 'battery'
  | 'mission'
  | 'pause';

/** Filter chips in wireframe order (Cd14). A chip shows only when it has events. */
export const TIMELINE_CATEGORIES: { id: TimelineCategory; label: string }[] = [
  { id: 'search', label: 'התחלה וסיום חיפוש' },
  { id: 'people', label: 'שיבוץ והצטרפות' },
  { id: 'reports', label: 'דיווחים ותצפיות' },
  { id: 'messages', label: 'הודעות' },
  { id: 'sos', label: 'SOS' },
  { id: 'coverage', label: 'כיסוי' },
  { id: 'boundary', label: 'יציאה מהפוליגון' },
  { id: 'contact', label: 'אובדן קשר' },
  { id: 'battery', label: 'סוללה חלשה' },
  { id: 'mission', label: 'שינויי מסע' },
  { id: 'pause', label: 'השהיה וחידוש' },
];

export const CATEGORY_OF: Record<TimelineEventType, TimelineCategory> = {
  'search.started': 'search',
  'search.finished': 'search',
  'participant.assigned': 'people',
  'participant.joined': 'people',
  'participant.ended': 'people',
  'participant.unassigned': 'people',
  'message.sent': 'messages',
  'polygon.renamed': 'mission',
  'report.submitted': 'reports',
  'sighting.added': 'reports',
  'sighting.heatmap_changed': 'reports',
  'sos.activated': 'sos',
  'sos.closed': 'sos',
  'coverage.threshold_reached': 'coverage',
  'searcher.left_polygon': 'boundary',
  'searcher.returned_to_polygon': 'boundary',
  'contact.lost': 'contact',
  'contact.restored': 'contact',
  'gps.lost_escalated': 'contact',
  'contact.no_updates': 'contact',
  'battery.low': 'battery',
  'mission.created': 'mission',
  'mission.ended': 'mission',
  'mission.details_changed': 'mission',
  'mission.profile_changed': 'mission',
  'mission.profile_suggested': 'mission',
  'lkp.changed': 'mission',
  'probability.version_created': 'mission',
  'polygon.created': 'mission',
  'polygon.boundary_changed': 'mission',
  'polygon.deleted': 'mission',
  'polygon.completed': 'search',
  'polygon.reactivated': 'search',
  'mission.paused': 'pause',
  'mission.resumed': 'pause',
};
