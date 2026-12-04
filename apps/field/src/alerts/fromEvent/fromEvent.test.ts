import type { MissionPolygon } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { alertFromEvent, type AlertContext } from '.';
import { makeCritical, makeMessage } from '../../messages/fixtures';
import { makeSos, OWN_PARTICIPANT_ID } from '../../sos/fixtures';

const missionId = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000009';
const ctx = (overrides: Partial<AlertContext> = {}): AlertContext => ({
  ownParticipantId: OWN_PARTICIPANT_ID,
  ownPolygonId: undefined,
  knownMessageIds: new Set(),
  cachedPolygons: undefined,
  ...overrides,
});
const ring = (x: number): [number, number][][] => [
  [
    [x, 31.7],
    [x + 0.01, 31.7],
    [x + 0.01, 31.71],
    [x, 31.7],
  ],
];
const polygon = (overrides: Partial<MissionPolygon> = {}): MissionPolygon => ({
  id: '00000000-0000-4000-8000-0000000000a1',
  missionId,
  name: 'A',
  status: 'active',
  coverage: 0,
  activeSearchers: 1,
  geometry: { type: 'Polygon', coordinates: ring(35) },
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
  ...overrides,
});
const fromOther = makeSos({ sender: { ...makeSos().sender, participantId: OTHER, callsign: 12, name: 'יוסי לוי' } });

describe('alertFromEvent', () => {
  it('raises an alert for an active SOS sent by another searcher', () => {
    const result = alertFromEvent({ type: 'sos.saved', missionId, sos: fromOther }, ctx());
    expect(result).toEqual({
      raise: expect.objectContaining({ id: `sos-${fromOther.id}`, kind: 'sos', href: null }),
    });
    expect(result && 'raise' in result && result.raise.text).toContain('יוסי לוי');
  });

  it('puts the SOS message in the alert text', () => {
    const sos = { ...fromOther, message: 'נפלתי' };
    const result = alertFromEvent({ type: 'sos.saved', missionId, sos }, ctx());
    expect(result && 'raise' in result && result.raise.text).toContain('נפלתי');
  });

  it("ignores the searcher's own SOS", () => {
    expect(alertFromEvent({ type: 'sos.saved', missionId, sos: makeSos() }, ctx())).toBeNull();
  });

  it('withdraws the alert when that SOS is closed', () => {
    const closed = { ...fromOther, status: 'closed' as const };
    expect(alertFromEvent({ type: 'sos.saved', missionId, sos: closed }, ctx())).toEqual({
      dismiss: `sos-${fromOther.id}`,
    });
  });

  it('raises an alert naming the changed details when the commander notified the searchers', () => {
    const mission = { updatedAt: '2026-10-03T10:00:00.000Z' } as never;
    const result = alertFromEvent(
      { type: 'mission.updated', missionId, mission, changedFields: ['description', 'missingPersonAge'] },
      ctx(),
    );
    expect(result).toEqual({
      raise: {
        id: 'details-2026-10-03T10:00:00.000Z',
        kind: 'details',
        title: 'פרטי הנעדר עודכנו',
        text: 'עודכנו: תיאור / לבוש, גיל',
        href: '/missing-person',
      },
    });
  });

  it('has no screen to open for a change of the mission name alone', () => {
    const mission = { updatedAt: '2026-10-03T10:00:00.000Z' } as never;
    const result = alertFromEvent(
      { type: 'mission.updated', missionId, mission, changedFields: ['name'] },
      ctx({ ownParticipantId: undefined }),
    );
    expect(result && 'raise' in result && result.raise.href).toBeNull();
  });

  it('ignores a quiet mission update', () => {
    const mission = { updatedAt: '2026-10-03T10:00:00.000Z' } as never;
    expect(alertFromEvent({ type: 'mission.updated', missionId, mission }, ctx())).toBeNull();
  });

  describe('a message from the commander (UC-C12)', () => {
    const received = (message = makeMessage()) =>
      ({ type: 'message.received', missionId, searcherId: OWN_PARTICIPANT_ID, message }) as const;

    it('raises an alert with the text, opening the messages', () => {
      const message = makeMessage();
      expect(alertFromEvent(received(message), ctx())).toEqual({
        raise: {
          id: `message-${message.id}`,
          kind: 'message',
          title: 'הודעה חדשה מהמנהל',
          text: message.body,
          href: '/messages',
        },
      });
    });

    it('says how important it is', () => {
      const title = (message: ReturnType<typeof makeMessage>) => {
        const result = alertFromEvent(received(message), ctx());
        return result && 'raise' in result ? result.raise.title : null;
      };
      expect(title(makeCritical())).toBe('הודעה קריטית מהמנהל');
      expect(title(makeMessage({ urgency: 'important' }))).toBe('הודעה חשובה מהמנהל');
    });

    it('raises none for a message the phone already has', () => {
      const message = makeMessage();
      expect(alertFromEvent(received(message), ctx({ knownMessageIds: new Set([message.id]) }))).toBeNull();
    });
  });

  it('raises one alert for a new LKP, opening the map (a second replaces the first)', () => {
    const lkp = { type: 'Point', coordinates: [35.1, 31.7] } as never;
    const result = alertFromEvent({ type: 'lkp.changed', missionId, lkp }, ctx());
    expect(result).toEqual({
      raise: { id: 'lkp', kind: 'lkp', title: 'ה-LKP עודכן', text: 'המיקום החדש מסומן במפה.', href: '/map' },
    });
  });

  describe('the boundary of the searcher’s own polygon', () => {
    const own = polygon();
    const saved = (p: MissionPolygon) => ({ type: 'polygon.saved', missionId, polygon: p }) as const;
    const ownCtx = (cached: MissionPolygon[] | undefined) => ctx({ ownPolygonId: own.id, cachedPolygons: cached });

    it('raises an alert naming the polygon when its geometry changed', () => {
      const moved = polygon({ geometry: { type: 'Polygon', coordinates: ring(35.5) } });
      expect(alertFromEvent(saved(moved), ownCtx([own]))).toEqual({
        raise: {
          id: `boundary-${own.id}`,
          kind: 'boundary',
          title: 'גבול הפוליגון שלך עודכן',
          text: 'הגבול של פוליגון A השתנה. בדקו את האזור במפה.',
          href: '/map',
        },
      });
    });

    it('raises none for a save that changed only the coverage or the name', () => {
      expect(alertFromEvent(saved(polygon({ coverage: 40 })), ownCtx([own]))).toBeNull();
      expect(alertFromEvent(saved(polygon({ name: 'B' })), ownCtx([own]))).toBeNull();
    });

    it('raises none for another polygon, with no polygon of their own, or without cached polygons', () => {
      const moved = polygon({ geometry: { type: 'Polygon', coordinates: ring(35.5) } });
      const other = polygon({ id: '00000000-0000-4000-8000-0000000000a2', geometry: moved.geometry });
      expect(alertFromEvent(saved(other), ownCtx([own, other]))).toBeNull();
      expect(alertFromEvent(saved(moved), ctx({ cachedPolygons: [own] }))).toBeNull();
      expect(alertFromEvent(saved(moved), ownCtx(undefined))).toBeNull();
      expect(alertFromEvent(saved(moved), ownCtx([]))).toBeNull();
    });
  });

  it('ignores other events', () => {
    const event = { type: 'polygon.deleted', missionId, polygonId: OTHER } as const;
    expect(alertFromEvent(event, ctx())).toBeNull();
  });
});
