import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import type {
  LkpPoint,
  Message,
  MessageRecipient,
  Mission,
  MissionPolygon,
  Participant,
  Report,
  Sighting,
  Sos,
  TimelineEvent,
  TimelineSubject,
} from '@trace/schemas';
import type { TimelineEventType } from '@trace/domain';

/** Server data shared by the mission tests. */
export const mission: Mission = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'מסע 0412',
  status: 'active',
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם אברהם',
    age: 74,
    disappearedAt: null,
    description: null,
    additionalInfo: null,
    profile: EMPTY_MISSION_PROFILE,
    photoUrl: null,
  },
  rallyPoint: { type: 'Point', coordinates: [35.1335, 31.7835] },
  lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T10:05:00.000Z' },
  located: null,
  stopped: null,
  createdAt: '2026-10-03T10:00:00.000Z',
  updatedAt: '2026-10-03T10:00:00.000Z',
};

export const polygonA: MissionPolygon = {
  id: '00000000-0000-4000-8000-0000000000a1',
  missionId: mission.id,
  name: 'ואדי צפוני',
  status: 'active',
  coverage: null,
  activeSearchers: 1,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [35.122, 31.77],
        [35.136, 31.77],
        [35.136, 31.781],
        [35.122, 31.781],
        [35.122, 31.77],
      ],
    ],
  },
  createdAt: '2026-10-03T10:00:00.000Z',
  updatedAt: '2026-10-03T10:00:00.000Z',
};

export const polygonB: MissionPolygon = {
  ...polygonA,
  id: '00000000-0000-4000-8000-0000000000b1',
  name: 'פוליגון 2',
  status: 'unassigned',
  activeSearchers: 0,
};

export const participants: Participant[] = [
  {
    id: '00000000-0000-4000-8000-000000000004',
    searcherId: '00000000-0000-4000-8000-000000000104',
    name: 'דנה כהן',
    phone: '+972526114085',
    callsign: 4,
    status: 'assigned',
    polygonId: polygonA.id,
    taskStatus: 'searching',
    position: [35.128, 31.775],
    positionAt: '2026-10-03T12:00:00.000Z',
    gpsUnavailableSince: null,
    battery: null,
    lastUpdateAt: null,
    offline: false,
    fieldProfile: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000009',
    searcherId: '00000000-0000-4000-8000-000000000109',
    name: 'מיכל פרץ',
    phone: '+972503371602',
    callsign: 9,
    status: 'available',
    polygonId: null,
    taskStatus: null,
    position: null,
    positionAt: null,
    gpsUnavailableSince: null,
    battery: null,
    lastUpdateAt: null,
    offline: false,
    fieldProfile: null,
  },
];

/** The mission's LKP history, newest first: the current LKP (13:05 Israel time) and the one it replaced (12:10). */
export const lkps: LkpPoint[] = [
  {
    id: '00000000-0000-4000-8000-0000000001c2',
    position: { type: 'Point', coordinates: [35.137, 31.769] },
    observedAt: '2026-10-03T10:05:00.000Z',
    current: true,
    sightingId: null,
    setBy: 'ישי',
    createdAt: '2026-10-03T10:08:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-0000000001c1',
    position: { type: 'Point', coordinates: [35.1398, 31.7398] },
    observedAt: '2026-10-03T09:10:00.000Z',
    current: false,
    sightingId: null,
    setBy: 'ישי',
    createdAt: '2026-10-03T10:00:00.000Z',
  },
];

const commander = { role: 'commander' as const, name: 'ישי', callsign: null };

/** A witness sighting at 14:22 Israel time, later than the LKP, so TRACE suggests it. */
export const sightingA: Sighting = {
  id: '00000000-0000-4000-8000-0000000005a1',
  missionId: mission.id,
  number: 1,
  position: { type: 'Point', coordinates: [35.1412, 31.7745] },
  observedAt: '2026-10-03T11:22:00.000Z',
  description: 'מטייל ראה אדם עם כובע אפור',
  source: 'witness',
  reportedBy: commander,
  lkpDecision: null,
  lkpCandidate: true,
  inHeatmap: false,
  createdAt: '2026-10-03T11:30:00.000Z',
};

/** The commander's own sighting at 16:02 that they rejected as the LKP. */
export const sightingB: Sighting = {
  ...sightingA,
  id: '00000000-0000-4000-8000-0000000005b1',
  number: 2,
  position: { type: 'Point', coordinates: [35.1441, 31.7712] },
  observedAt: '2026-10-03T13:02:00.000Z',
  description: null,
  source: 'self',
  lkpDecision: 'rejected',
  lkpCandidate: false,
  createdAt: '2026-10-03T13:10:00.000Z',
};

/** A searcher's own sighting at 16:58 Israel time (UC-F10): later than the LKP and sightingA, so TRACE suggests it. */
export const sightingC: Sighting = {
  ...sightingA,
  id: '00000000-0000-4000-8000-0000000005c1',
  number: 3,
  position: { type: 'Point', coordinates: [35.1412, 31.7745] },
  observedAt: '2026-10-03T13:58:00.000Z',
  description: null,
  source: 'self',
  reportedBy: { role: 'searcher', name: 'אלון שגיא', callsign: 7 },
  lkpDecision: null,
  lkpCandidate: true,
  inHeatmap: false,
  createdAt: '2026-10-03T14:00:00.000Z',
};

const commanderActor = { kind: 'commander', userId: '00000000-0000-4000-8000-000000000201', name: 'מנהל' } as const;
const searcher07 = {
  kind: 'searcher',
  participantId: '00000000-0000-4000-8000-000000000007',
  callsign: 7,
  name: 'אלון שגיא',
} as const;
const subjectOf = (
  kind: TimelineSubject['kind'],
  label: string | null,
  id = '00000000-0000-4000-8000-0000000000f1',
  callsign: number | null = null,
): TimelineSubject => ({ kind, id, label, callsign });

/** One event of every type, as the API returns them. */
/** An LKP change that moved the point: the observation time changed from an earlier one. */
export const lkpMovedEvent: TimelineEvent = {
  id: '00000000-0000-4000-8000-000000000320',
  missionId: mission.id,
  occurredAt: '2026-10-03T12:00:00.000Z',
  type: 'lkp.changed',
  actor: commanderActor,
  subject: subjectOf('lkp', null),
  details: { observedAt: '2026-10-03T12:00:00.000Z', previousObservedAt: '2026-10-03T10:05:00.000Z' },
};

export const eventSamples: Record<TimelineEventType, TimelineEvent> = {
  'mission.created': {
    id: '00000000-0000-4000-8000-000000000301',
    missionId: mission.id,
    occurredAt: '2026-10-03T10:00:00.000Z',
    type: 'mission.created',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: {},
  },
  'mission.paused': {
    id: '00000000-0000-4000-8000-000000000302',
    missionId: mission.id,
    occurredAt: '2026-10-03T11:00:00.000Z',
    type: 'mission.paused',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: {},
  },
  'mission.resumed': {
    id: '00000000-0000-4000-8000-000000000303',
    missionId: mission.id,
    occurredAt: '2026-10-03T11:30:00.000Z',
    type: 'mission.resumed',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: {},
  },
  'mission.ended': {
    id: '00000000-0000-4000-8000-000000000304',
    missionId: mission.id,
    occurredAt: '2026-10-03T17:52:00.000Z',
    type: 'mission.ended',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: { outcome: 'located' },
  },
  'lkp.changed': {
    id: '00000000-0000-4000-8000-000000000305',
    missionId: mission.id,
    occurredAt: '2026-10-03T10:01:00.000Z',
    type: 'lkp.changed',
    actor: commanderActor,
    subject: subjectOf('lkp', null),
    details: { observedAt: '2026-10-03T10:05:00.000Z', previousObservedAt: null },
  },
  'polygon.created': {
    id: '00000000-0000-4000-8000-000000000306',
    missionId: mission.id,
    occurredAt: '2026-10-03T10:20:00.000Z',
    type: 'polygon.created',
    actor: commanderActor,
    subject: subjectOf('polygon', 'ואדי צפוני', polygonA.id),
    details: {},
  },
  'polygon.boundary_changed': {
    id: '00000000-0000-4000-8000-000000000307',
    missionId: mission.id,
    occurredAt: '2026-10-03T10:40:00.000Z',
    type: 'polygon.boundary_changed',
    actor: commanderActor,
    subject: subjectOf('polygon', 'ואדי צפוני', polygonA.id),
    details: { searchersOutside: 0 },
  },
  'polygon.deleted': {
    id: '00000000-0000-4000-8000-000000000308',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:00:00.000Z',
    type: 'polygon.deleted',
    actor: commanderActor,
    subject: subjectOf('polygon', 'פוליגון 2', polygonB.id),
    details: {},
  },
  'polygon.completed': {
    id: '00000000-0000-4000-8000-000000000330',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:05:00.000Z',
    type: 'polygon.completed',
    actor: commanderActor,
    subject: subjectOf('polygon', 'ואדי צפוני', polygonA.id),
    details: { endedTasks: 2 },
  },
  'polygon.reactivated': {
    id: '00000000-0000-4000-8000-000000000331',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:07:00.000Z',
    type: 'polygon.reactivated',
    actor: commanderActor,
    subject: subjectOf('polygon', 'ואדי צפוני', polygonA.id),
    details: {},
  },
  'search.started': {
    id: '00000000-0000-4000-8000-000000000309',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:10:00.000Z',
    type: 'search.started',
    actor: searcher07,
    subject: subjectOf('polygon', 'חורשת אורנים', polygonA.id),
    details: {},
  },
  'search.finished': {
    id: '00000000-0000-4000-8000-000000000341',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:20:00.000Z',
    type: 'search.finished',
    actor: searcher07,
    subject: subjectOf('polygon', 'חורשת אורנים', polygonA.id),
    details: {},
  },
  'polygon.renamed': {
    id: '00000000-0000-4000-8000-000000000342',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:21:00.000Z',
    type: 'polygon.renamed',
    actor: commanderActor,
    subject: subjectOf('polygon', 'ואדי צפוני', polygonA.id),
    details: { previousName: 'פוליגון 1' },
  },
  'participant.assigned': {
    id: '00000000-0000-4000-8000-000000000343',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:22:00.000Z',
    type: 'participant.assigned',
    actor: commanderActor,
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { polygonId: polygonA.id, polygonName: 'ואדי צפוני', previousPolygonName: 'חורשת אורנים' },
  },
  'participant.joined': {
    id: '00000000-0000-4000-8000-000000000344',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:23:00.000Z',
    type: 'participant.joined',
    actor: searcher07,
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { rejoined: false },
  },
  'participant.ended': {
    id: '00000000-0000-4000-8000-000000000345',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:24:00.000Z',
    type: 'participant.ended',
    actor: commanderActor,
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: {},
  },
  'participant.unassigned': {
    id: '00000000-0000-4000-8000-000000000399',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:24:30.000Z',
    type: 'participant.unassigned',
    actor: commanderActor,
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { polygonName: 'ואדי צפוני' },
  },
  'message.sent': {
    id: '00000000-0000-4000-8000-000000000346',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:25:00.000Z',
    type: 'message.sent',
    actor: commanderActor,
    subject: subjectOf('message', null),
    details: { urgency: 'critical', recipients: 3 },
  },
  'sighting.added': {
    id: '00000000-0000-4000-8000-000000000347',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:20:00.000Z',
    type: 'sighting.added',
    actor: { kind: 'searcher', participantId: searcher07.participantId, callsign: 7, name: 'אלון שגיא' },
    subject: subjectOf('sighting', null),
    details: { source: 'witness' },
  },
  'probability.version_created': {
    id: '00000000-0000-4000-8000-000000000349',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:26:00.000Z',
    type: 'probability.version_created',
    actor: { kind: 'system' },
    subject: subjectOf('mission', mission.name, mission.id),
    details: { version: 2, reasons: ['lkp_changed'] },
  },
  'sighting.heatmap_changed': {
    id: '00000000-0000-4000-8000-000000000348',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:25:00.000Z',
    type: 'sighting.heatmap_changed',
    actor: commanderActor,
    subject: subjectOf('sighting', null),
    details: { included: true, source: 'witness' },
  },
  'report.submitted': {
    id: '00000000-0000-4000-8000-00000000030a',
    missionId: mission.id,
    occurredAt: '2026-10-03T12:30:00.000Z',
    type: 'report.submitted',
    actor: searcher07,
    subject: subjectOf('report', 'מפגע, מדרון חלק'),
    details: {},
  },
  'coverage.threshold_reached': {
    id: '00000000-0000-4000-8000-00000000030b',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:00:00.000Z',
    type: 'coverage.threshold_reached',
    actor: { kind: 'system' },
    subject: subjectOf('polygon', 'ואדי צפוני', polygonA.id),
    details: { threshold: 80 },
  },
  'contact.lost': {
    id: '00000000-0000-4000-8000-00000000030c',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:30:00.000Z',
    type: 'contact.lost',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: {},
  },
  'contact.restored': {
    id: '00000000-0000-4000-8000-00000000031e',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:40:00.000Z',
    type: 'contact.restored',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: {},
  },
  'searcher.left_polygon': {
    id: '00000000-0000-4000-8000-00000000031f',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:50:00.000Z',
    type: 'searcher.left_polygon',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { polygonId: '00000000-0000-4000-8000-0000000000a1', polygonName: 'ואדי צפוני', meters: 80 },
  },
  'searcher.returned_to_polygon': {
    id: '00000000-0000-4000-8000-000000000320',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:55:00.000Z',
    type: 'searcher.returned_to_polygon',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { polygonId: '00000000-0000-4000-8000-0000000000a1', polygonName: 'ואדי צפוני' },
  },
  'battery.low': {
    id: '00000000-0000-4000-8000-00000000030f',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:50:00.000Z',
    type: 'battery.low',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { level: 19 },
  },
  'gps.lost_escalated': {
    id: '00000000-0000-4000-8000-000000000321',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:55:00.000Z',
    type: 'gps.lost_escalated',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { since: '2026-10-03T13:50:00.000Z' },
  },
  'contact.no_updates': {
    id: '00000000-0000-4000-8000-000000000322',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:58:00.000Z',
    type: 'contact.no_updates',
    actor: { kind: 'system' },
    subject: subjectOf('participant', 'אלון שגיא', searcher07.participantId, 7),
    details: { lastUpdateAt: '2026-10-03T13:50:00.000Z' },
  },
  'sos.activated': {
    id: '00000000-0000-4000-8000-00000000030d',
    missionId: mission.id,
    occurredAt: '2026-10-03T13:58:00.000Z',
    type: 'sos.activated',
    actor: searcher07,
    subject: subjectOf('sos', 'חורשת אורנים'),
    details: { message: 'נפלתי, כאב ברגל' },
  },
  'sos.closed': {
    id: '00000000-0000-4000-8000-00000000030e',
    missionId: mission.id,
    occurredAt: '2026-10-03T14:05:00.000Z',
    type: 'sos.closed',
    actor: commanderActor,
    subject: subjectOf('sos', 'חורשת אורנים'),
    details: {},
  },
  'mission.details_changed': {
    id: '00000000-0000-4000-8000-00000000030f',
    missionId: mission.id,
    occurredAt: '2026-10-03T14:10:00.000Z',
    type: 'mission.details_changed',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: { fields: ['description', 'additionalInfo'] },
  },
  'mission.profile_changed': {
    id: '00000000-0000-4000-8000-000000000310',
    missionId: mission.id,
    occurredAt: '2026-10-03T14:12:00.000Z',
    type: 'mission.profile_changed',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: { fields: ['lpbCategory', 'mobility'] },
  },
  'mission.profile_suggested': {
    id: '00000000-0000-4000-8000-000000000310',
    missionId: mission.id,
    occurredAt: '2026-10-03T14:12:00.000Z',
    type: 'mission.profile_suggested',
    actor: commanderActor,
    subject: subjectOf('mission', 'מסע 0412', mission.id),
    details: { fields: ['lpbCategory', 'mobility'] },
  },
};

/** A short mission history, oldest first, as the API returns it. */
export const timelineEvents: TimelineEvent[] = [
  eventSamples['mission.created'],
  eventSamples['lkp.changed'],
  eventSamples['polygon.created'],
  eventSamples['polygon.boundary_changed'],
  eventSamples['sos.activated'],
];

const recipientOf = (
  callsign: number,
  name: string,
  times: Pick<MessageRecipient, 'deliveredAt' | 'readAt' | 'acknowledgedAt'>,
): MessageRecipient => ({
  participantId: `00000000-0000-4000-8000-00000000000${callsign}`,
  searcherId: `00000000-0000-4000-8000-00000000010${callsign}`,
  callsign,
  name,
  status: times.acknowledgedAt ? 'acknowledged' : times.readAt ? 'read' : 'sent',
  ...times,
});

/** A normal message to polygonA at 16:35 Israel time: one recipient read it, the other has not received it. */
export const messageNormal: Message = {
  id: '00000000-0000-4000-8000-0000000007a1',
  missionId: mission.id,
  urgency: 'normal',
  body: 'חזרו לכינוס בנקודת הריכוז',
  target: { kind: 'polygons', polygons: [{ id: polygonA.id, name: polygonA.name }] },
  sender: { name: 'ישי', role: 'commander' },
  sentAt: '2026-10-03T13:35:00.000Z',
  recipients: [
    recipientOf(4, 'דנה כהן', {
      deliveredAt: '2026-10-03T13:35:05.000Z',
      readAt: '2026-10-03T13:36:00.000Z',
      acknowledgedAt: null,
    }),
    recipientOf(5, 'רון לוי', { deliveredAt: null, readAt: null, acknowledgedAt: null }),
  ],
};

/** A critical message to the whole mission at 17:10: acknowledged, read, and delivered but not read. */
export const messageCritical: Message = {
  id: '00000000-0000-4000-8000-0000000007b1',
  missionId: mission.id,
  urgency: 'critical',
  body: 'מזג האוויר מתדרדר, יש לצאת מהשטח',
  target: { kind: 'mission' },
  sender: { name: 'ישי', role: 'commander' },
  sentAt: '2026-10-03T14:10:00.000Z',
  recipients: [
    recipientOf(4, 'דנה כהן', {
      deliveredAt: '2026-10-03T14:10:05.000Z',
      readAt: '2026-10-03T14:11:00.000Z',
      acknowledgedAt: '2026-10-03T14:12:00.000Z',
    }),
    recipientOf(7, 'אלון שגיא', {
      deliveredAt: '2026-10-03T14:10:06.000Z',
      readAt: '2026-10-03T14:13:00.000Z',
      acknowledgedAt: null,
    }),
    recipientOf(9, 'מיכל פרץ', {
      deliveredAt: '2026-10-03T14:10:07.000Z',
      readAt: null,
      acknowledgedAt: null,
    }),
  ],
};

/** A message to one searcher, read. */
export const messageToOne: Message = {
  id: '00000000-0000-4000-8000-0000000007c1',
  missionId: mission.id,
  urgency: 'important',
  body: 'בדקו קשר',
  target: { kind: 'searcher', participantId: '00000000-0000-4000-8000-000000000009', callsign: 9, name: 'מיכל פרץ' },
  sender: { name: 'ישי', role: 'commander' },
  sentAt: '2026-10-03T12:00:00.000Z',
  recipients: [
    recipientOf(9, 'מיכל פרץ', {
      deliveredAt: '2026-10-03T12:00:05.000Z',
      readAt: '2026-10-03T12:01:00.000Z',
      acknowledgedAt: null,
    }),
  ],
};

const searcherReporter = (name: string, callsign: number) => ({ role: 'searcher' as const, name, callsign });

/** A finding at 16:44 Israel time with a photo: New. */
export const reportFinding: Report = {
  id: '00000000-0000-4000-8000-0000000007a1',
  missionId: mission.id,
  polygonId: polygonA.id,
  type: 'finding',
  status: 'new',
  text: 'כפפה אפורה ליד השביל',
  position: { type: 'Point', coordinates: [35.1301, 31.7742] },
  accuracy: 5.4,
  reportedAt: '2026-10-03T13:44:00.000Z',
  reportedBy: searcherReporter('דנה כהן', 4),
  hasPhoto: true,
  photoUrl: `/api/missions/${mission.id}/reports/00000000-0000-4000-8000-0000000007a1/photo?v=1`,
  createdAt: '2026-10-03T13:44:05.000Z',
};

/** A hazard at 16:31 Israel time without a photo: Handled. */
export const reportHazard: Report = {
  id: '00000000-0000-4000-8000-0000000007a2',
  missionId: mission.id,
  polygonId: null,
  type: 'hazard',
  status: 'handled',
  text: 'מדרון חלק',
  position: { type: 'Point', coordinates: [35.1252, 31.7721] },
  accuracy: null,
  reportedAt: '2026-10-03T13:31:00.000Z',
  reportedBy: searcherReporter('מיכל פרץ', 9),
  hasPhoto: false,
  photoUrl: null,
  createdAt: '2026-10-03T13:31:05.000Z',
};

/** "The missing person was located" at 16:51 Israel time: New, so a critical alert. */
export const reportLocated: Report = {
  id: '00000000-0000-4000-8000-0000000007a3',
  missionId: mission.id,
  polygonId: polygonA.id,
  type: 'located',
  status: 'new',
  text: 'אדם במעיל חום יושב ליד הנחל',
  position: { type: 'Point', coordinates: [35.1318, 31.7752] },
  accuracy: 5,
  reportedAt: '2026-10-03T13:51:00.000Z',
  reportedBy: searcherReporter('שחר מור', 2),
  hasPhoto: false,
  photoUrl: null,
  createdAt: '2026-10-03T13:51:04.000Z',
};

/** The mission's reports, newest first. */
export const reports: Report[] = [reportLocated, reportFinding, reportHazard];

const sosSender = { participantId: participants[0]?.id ?? '', searcherId: participants[0]?.searcherId ?? '' };

/** An active SOS from searcher 04 (דנה כהן) in polygon A, with a location and a message. */
export const sosActive: Sos = {
  id: '00000000-0000-4000-8000-0000000009a1',
  missionId: mission.id,
  status: 'active',
  sender: { ...sosSender, callsign: 4, name: 'דנה כהן' },
  polygon: { id: polygonA.id, name: polygonA.name },
  message: 'נפלתי, כאב ברגל',
  location: {
    position: { type: 'Point', coordinates: [35.1291, 31.7733] },
    recordedAt: '2026-10-03T13:58:00.000Z',
    accuracy: 8,
  },
  recipientCount: 3,
  activatedAt: '2026-10-03T13:58:10.000Z',
  closedAt: null,
  closedBy: null,
  track: [],
};

/** An SOS from searcher 09 closed by the commander: history. No message, no location. */
export const sosClosed: Sos = {
  id: '00000000-0000-4000-8000-0000000009a2',
  missionId: mission.id,
  status: 'closed',
  sender: {
    participantId: '00000000-0000-4000-8000-000000000009',
    searcherId: '00000000-0000-4000-8000-000000000109',
    callsign: 9,
    name: 'מיכל פרץ',
  },
  polygon: null,
  message: null,
  location: null,
  recipientCount: 0,
  activatedAt: '2026-10-03T12:20:00.000Z',
  closedAt: '2026-10-03T12:26:00.000Z',
  closedBy: { role: 'commander', name: 'מנהל' },
  track: [],
};

/** The mission's SOS, newest first. */
export const sosList: Sos[] = [sosActive, sosClosed];
