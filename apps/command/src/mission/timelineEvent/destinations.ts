import type { TimelineEventType } from '@trace/domain';
import type { MissionView } from '../MissionNav';

/** A mission screen an event row can lead to. */
export type EventDestination = Extract<
  MissionView,
  'map' | 'polygons' | 'searchers' | 'reports' | 'sightings' | 'messages' | 'sos'
>;

export const DESTINATION_LABEL: Record<EventDestination, string> = {
  map: 'מפה',
  polygons: 'אזורי חיפוש',
  searchers: 'מחפשים',
  reports: 'דיווחים',
  sightings: 'תצפיות',
  messages: 'הודעות',
  sos: 'SOS',
};

/** Where "מעבר אל" leads from each kind of event (Cd14): the screen that shows what the event is about. */
export const DESTINATION_OF: Record<TimelineEventType, EventDestination | null> = {
  'mission.created': null,
  'mission.paused': null,
  'mission.resumed': null,
  'mission.ended': null,
  'mission.details_changed': null,
  'mission.profile_changed': null,
  'mission.profile_suggested': null,
  'lkp.changed': 'map',
  'probability.version_created': 'map',
  'polygon.created': 'map',
  'polygon.boundary_changed': 'map',
  'polygon.deleted': null,
  'polygon.renamed': 'polygons',
  'polygon.completed': 'polygons',
  'polygon.reactivated': 'polygons',
  'coverage.threshold_reached': 'polygons',
  'search.started': 'searchers',
  'search.finished': 'searchers',
  'participant.assigned': 'searchers',
  'participant.joined': 'searchers',
  'participant.ended': 'searchers',
  'participant.unassigned': 'searchers',
  'searcher.left_polygon': 'searchers',
  'searcher.returned_to_polygon': 'searchers',
  'contact.lost': 'searchers',
  'contact.restored': 'searchers',
  'contact.no_updates': 'searchers',
  'gps.lost_escalated': 'searchers',
  'battery.low': 'searchers',
  'report.submitted': 'reports',
  'sighting.added': 'sightings',
  'sighting.heatmap_changed': 'sightings',
  'message.sent': 'messages',
  'sos.activated': 'sos',
  'sos.closed': 'sos',
};
