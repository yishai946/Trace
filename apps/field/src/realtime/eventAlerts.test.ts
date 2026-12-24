import { MISSION_PAUSED_MESSAGE } from '@trace/domain';
import type { MissionPolygon } from '@trace/schemas';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyEvent } from '.';
import { useAlerts } from '../alerts';
import { unreadCount, useNotificationCenter } from '../notifications/center';
import { makeCritical } from '../messages/fixtures';
import { makeSos } from '../sos/fixtures';
import { missionKeys } from '../mission/queries';
import { useSession } from '../state/session';

vi.mock('../tracking', () => ({ syncOutbox: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../offline/store', () => ({ clearOfflinePackages: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../offline/refreshPackage', () => ({ requestOfflineRefresh: vi.fn().mockResolvedValue(undefined) }));

const missionId = '00000000-0000-4000-8000-000000000001';
const POLYGON_ID = '00000000-0000-4000-8000-0000000000a1';
const polygon = (x: number): MissionPolygon => ({
  id: POLYGON_ID,
  missionId,
  name: 'A',
  status: 'active',
  coverage: 0,
  activeSearchers: 1,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, 31.7],
        [x + 0.01, 31.7],
        [x + 0.01, 31.71],
        [x, 31.7],
      ],
    ],
  },
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
});
const alerts = () => useAlerts.getState().alerts;

describe('the alerts applyEvent raises', () => {
  let queryClient: QueryClient;
  beforeEach(() => {
    queryClient = new QueryClient();
    useAlerts.setState(useAlerts.getInitialState());
    useNotificationCenter.setState(useNotificationCenter.getInitialState());
    useSession.setState({
      ...useSession.getInitialState(),
      missionId,
      participation: { id: 'p1', callsign: 7, status: 'assigned', polygonId: POLYGON_ID, taskStatus: 'searching' },
    });
  });

  it('pops up a critical message from the commander, once', () => {
    const message = makeCritical();
    queryClient.setQueryData(missionKeys.messages(missionId), []);
    const event = { type: 'message.received', missionId, searcherId: 'p1', message } as const;
    applyEvent(queryClient, event);
    expect(alerts()).toMatchObject([{ kind: 'message', title: 'הודעה קריטית מהמנהל', text: message.body }]);

    // The message is in the list now: the same event again, or a dismissed alert, is not news.
    useAlerts.getState().dismissKind('message');
    applyEvent(queryClient, event);
    expect(alerts()).toEqual([]);
  });

  it('raises an alert for a new LKP', () => {
    const lkp = { type: 'Point', coordinates: [35.1, 31.7] } as never;
    applyEvent(queryClient, { type: 'lkp.changed', missionId, lkp });
    expect(alerts()).toMatchObject([{ id: 'lkp', kind: 'lkp', href: '/map' }]);
  });

  it('compares a saved polygon with the cached one: a changed boundary of their own raises, nothing cached does not', () => {
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: polygon(35.5) });
    expect(alerts()).toEqual([]);

    queryClient.setQueryData(missionKeys.polygons(missionId), [polygon(35)]);
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: { ...polygon(35), coverage: 12 } });
    expect(alerts()).toEqual([]);
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: polygon(35.5) });
    expect(alerts()).toMatchObject([{ kind: 'boundary', text: 'הגבול של פוליגון A השתנה. בדקו את האזור במפה.' }]);
  });

  it('remembers the boundary a live change brought, so the next join does not tell it again', () => {
    queryClient.setQueryData(missionKeys.polygons(missionId), [polygon(35)]);
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: polygon(35.5) });
    expect(useNotificationCenter.getState().boundary).toEqual({
      polygonId: POLYGON_ID,
      geometry: JSON.stringify(polygon(35.5).geometry),
    });
  });

  it('has no boundary alert for a searcher without a polygon', () => {
    useSession.setState({
      participation: { id: 'p1', callsign: 7, status: 'available', polygonId: null, taskStatus: null },
    });
    queryClient.setQueryData(missionKeys.polygons(missionId), [polygon(35)]);
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: polygon(35.5) });
    expect(alerts()).toEqual([]);
  });

  it('keeps a notification of an event after its alert is dismissed', () => {
    const lkp = { type: 'Point', coordinates: [35.1, 31.7] } as never;
    applyEvent(queryClient, { type: 'lkp.changed', missionId, lkp });
    useAlerts.getState().dismissKind('lkp');
    expect(useNotificationCenter.getState().items).toMatchObject([{ kind: 'lkp', title: 'ה-LKP עודכן' }]);
  });

  it('compares the new status of the mission with the one cached before the event', () => {
    const cached = { id: missionId, status: 'active' } as never;
    queryClient.setQueryData(missionKeys.mission(missionId), cached);
    const paused = { ...(cached as object), status: 'paused' } as never;
    applyEvent(queryClient, { type: 'mission.updated', missionId, mission: paused });
    applyEvent(queryClient, { type: 'mission.updated', missionId, mission: paused });
    expect(useNotificationCenter.getState().items.map((n) => n.title)).toEqual(['המסע הושהה']);
  });

  it('marks the notification of an SOS as handled when it is closed, and not one that was never raised', () => {
    const sos = makeSos({ sender: { ...makeSos().sender, participantId: 'p9' } });
    applyEvent(queryClient, { type: 'sos.saved', missionId, sos });
    expect(unreadCount(useNotificationCenter.getState())).toBe(1);
    applyEvent(queryClient, { type: 'sos.saved', missionId, sos: { ...sos, status: 'closed' } });
    expect(unreadCount(useNotificationCenter.getState())).toBe(0);
    expect(useNotificationCenter.getState().items).toHaveLength(1);
    applyEvent(queryClient, { type: 'sos.saved', missionId, sos: { ...sos, id: 'other', status: 'closed' } });
    expect(useNotificationCenter.getState().read).toEqual([`sos-${sos.id}`]);
  });

  it('remembers the mission after an event, to tell later what changed while the phone is away', () => {
    queryClient.setQueryData(missionKeys.mission(missionId), { id: missionId, status: 'active', lkp: null });
    const paused = { id: missionId, status: 'paused', lkp: null } as never;
    applyEvent(queryClient, { type: 'mission.updated', missionId, mission: paused });
    expect(useNotificationCenter.getState().baseline).toEqual({ status: 'paused', lkp: null });
  });
});

describe('when the commander resumes the mission', () => {
  it('withdraws the pause message, and keeps other messages', () => {
    useSession.setState({ ...useSession.getInitialState(), missionId });
    useAlerts.setState(useAlerts.getInitialState());
    const message = { kind: 'message', title: 'הודעה', href: null } as const;
    useAlerts.getState().raise({ ...message, id: 'paused', text: MISSION_PAUSED_MESSAGE });
    useAlerts.getState().raise({ ...message, id: 'other', text: 'התקדמו צפונה' });
    useAlerts.getState().dismissText(MISSION_PAUSED_MESSAGE);
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['other']);
  });
});
