import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { notificationsFromEvent, type NotificationContext } from '.';
import { isolate } from '../../i18n/rtl';
import { makeCritical } from '../../messages/fixtures';
import { makeSos, OWN_PARTICIPANT_ID } from '../../sos/fixtures';

const missionId = '00000000-0000-4000-8000-000000000001';
const POLYGON_ID = '00000000-0000-4000-8000-0000000000a1';
const OTHER_POLYGON_ID = '00000000-0000-4000-8000-0000000000a2';
const NOW = '2026-12-04T10:00:00.000Z';

const polygon = (id: string, name: string): MissionPolygon => ({
  id,
  missionId,
  name,
  status: 'active',
  coverage: 0,
  activeSearchers: 1,
  geometry: { type: 'Polygon', coordinates: [[[35, 31.7]]] },
  createdAt: NOW,
  updatedAt: NOW,
});
const own = (overrides: Partial<OwnParticipation> = {}): OwnParticipation => ({
  id: OWN_PARTICIPANT_ID,
  callsign: 7,
  status: 'available',
  polygonId: null,
  taskStatus: null,
  ...overrides,
});
const ctx = (overrides: Partial<NotificationContext> = {}): NotificationContext => ({
  now: NOW,
  ownParticipantId: OWN_PARTICIPANT_ID,
  ownPolygonId: undefined,
  knownMessageIds: new Set(),
  cachedPolygons: [polygon(POLYGON_ID, 'A'), polygon(OTHER_POLYGON_ID, 'B')],
  participation: own(),
  selfFinishing: false,
  missionStatus: 'active',
  ...overrides,
});
const mission = (status: string) => ({ type: 'mission.updated', missionId, mission: { status } }) as never;
const participant = (p: Partial<OwnParticipation>) =>
  ({ type: 'participant.updated', missionId, participant: own(p) }) as never;

describe('notificationsFromEvent', () => {
  it('turns a message from the commander into a notification that opens the messages', () => {
    const message = makeCritical();
    const result = notificationsFromEvent({ type: 'message.received', missionId, searcherId: 'p1', message }, ctx());
    expect(result).toEqual([
      {
        id: `message-${message.id}`,
        kind: 'message',
        title: 'הודעה קריטית מהמנהל',
        text: message.body,
        href: '/messages',
        occurredAt: NOW,
      },
    ]);
  });

  it('makes a new notification for each change of the LKP and of the boundary', () => {
    const lkp = { type: 'Point', coordinates: [35.1, 31.7] } as never;
    const first = notificationsFromEvent({ type: 'lkp.changed', missionId, lkp }, ctx());
    const later = notificationsFromEvent(
      { type: 'lkp.changed', missionId, lkp },
      ctx({ now: '2026-12-04T11:00:00.000Z' }),
    );
    expect(first[0]?.kind).toBe('lkp');
    expect(first[0]?.id).not.toBe(later[0]?.id);
  });

  it('keeps an SOS from another searcher in the polygon, with where it was sent from', () => {
    const sos = makeSos({
      sender: { ...makeSos().sender, participantId: 'other', callsign: 12, name: 'יוסי' },
      polygon: { id: POLYGON_ID, name: 'A' },
    });
    const [n] = notificationsFromEvent({ type: 'sos.saved', missionId, sos }, ctx());
    expect(n).toMatchObject({ kind: 'sos', title: 'SOS ממחפש אחר', href: null });
    expect(n?.text).toContain('בפוליגון');
  });

  it('has nothing for the own SOS or a closed one', () => {
    const closed = makeSos({ status: 'closed' as never });
    expect(notificationsFromEvent({ type: 'sos.saved', missionId, sos: closed }, ctx())).toEqual([]);
  });

  it('tells of an assignment to a polygon, by its name', () => {
    const [n] = notificationsFromEvent(
      participant({ status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'ready' }),
      ctx(),
    );
    expect(n).toMatchObject({
      kind: 'assignment',
      title: 'שובצת לפוליגון',
      text: `פוליגון ${isolate('A')}`,
      href: '/map',
    });
  });

  it('tells of a move to another polygon', () => {
    const [n] = notificationsFromEvent(
      participant({ status: 'assigned', polygonId: OTHER_POLYGON_ID, taskStatus: 'ready' }),
      ctx({ participation: own({ status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'ready' }) }),
    );
    expect(n).toMatchObject({ title: 'הועברת לפוליגון', text: `פוליגון ${isolate('B')}` });
  });

  it('tells of a resumed search and of an end by the commander, but not of own finishing', () => {
    const before = own({ status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'paused' });
    const [resumed] = notificationsFromEvent(
      participant({ status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'ready' }),
      ctx({ participation: before }),
    );
    expect(resumed).toMatchObject({ kind: 'assignment', title: 'החיפוש חודש' });
    const ended = participant({ status: 'ended', polygonId: POLYGON_ID, taskStatus: 'finished' });
    expect(notificationsFromEvent(ended, ctx({ participation: before }))[0]).toMatchObject({
      title: 'הפעילות שלך הסתיימה',
    });
    expect(notificationsFromEvent(ended, ctx({ participation: before, selfFinishing: true }))).toEqual([]);
  });

  it('has nothing for a task status the searcher changed themselves', () => {
    const before = own({ status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'searching' });
    const paused = participant({ status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'paused' });
    expect(notificationsFromEvent(paused, ctx({ participation: before }))).toEqual([]);
  });

  it('tells when the mission was paused, resumed, located or stopped, not when its status stays', () => {
    const title = (status: string, missionStatus: NotificationContext['missionStatus']) =>
      notificationsFromEvent(mission(status), ctx({ missionStatus }))[0]?.title;
    expect(title('paused', 'active')).toBe('המסע הושהה');
    expect(title('active', 'paused')).toBe('המסע חודש');
    expect(title('ended_located', 'active')).toBe('המסע הסתיים: הנעדר אותר');
    expect(title('ended_stopped', 'paused')).toBe('המסע הופסק');
    expect(title('active', 'active')).toBeUndefined();
    expect(title('paused', undefined)).toBeUndefined();
  });

  it('keeps the details notification when the same event also changes the status', () => {
    const event = {
      ...(mission('paused') as object),
      mission: { status: 'paused', updatedAt: 'u' },
      changedFields: ['age'],
    } as never;
    const kinds = notificationsFromEvent(event, ctx()).map((n) => n.kind);
    expect(kinds.sort()).toEqual(['details', 'mission']);
  });
});
