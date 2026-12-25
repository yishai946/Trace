import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { QueryClient } from '@tanstack/react-query';
import type { Mission, MissionPolygon, OwnParticipation } from '@trace/schemas';
import { beforeEach, describe, expect, it } from 'vitest';
import { missionKeys } from '../../mission/queries';
import { useSession } from '../../state/session';
import { useNotificationCenter } from '../center';
import { missionBaseline } from '../missed';
import { makeSos } from '../../sos/fixtures';
import { announceMissionChanges, announceParticipationChange, handleClosedSos } from '.';

const missionId = '00000000-0000-4000-8000-000000000001';
const now = '2026-12-04T10:00:00.000Z';
const mission = (status: Mission['status'] = 'active'): Mission => ({
  id: missionId,
  name: 'מסע',
  status,
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם',
    age: 74,
    disappearedAt: null,
    description: null,
    additionalInfo: null,
    profile: EMPTY_MISSION_PROFILE,
    photoUrl: null,
  },
  rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
  lkp: null,
  located: null,
  stopped: null,
  createdAt: now,
  updatedAt: now,
});
const own = (change: Partial<OwnParticipation> = {}): OwnParticipation => ({
  id: '00000000-0000-4000-8000-0000000000aa',
  callsign: 1,
  status: 'assigned',
  polygonId: null,
  taskStatus: null,
  ...change,
});
const center = () => useNotificationCenter.getState();
let client: QueryClient;

beforeEach(() => {
  client = new QueryClient();
  useNotificationCenter.setState(useNotificationCenter.getInitialState());
  useSession.setState({ ...useSession.getInitialState(), token: 't', missionId });
});

describe('announceMissionChanges', () => {
  it('raises what changed since the phone last knew the mission, then remembers the new state', () => {
    center().setBaseline(missionBaseline(mission()));
    client.setQueryData(missionKeys.mission(missionId), mission('paused'));
    announceMissionChanges(client, missionId, now);
    expect(center().items.map((n) => n.title)).toEqual(['המסע הושהה']);
    announceMissionChanges(client, missionId, '2026-12-04T10:05:00.000Z');
    expect(center().items).toHaveLength(1);
  });

  it('only learns the state when the phone knew nothing before', () => {
    client.setQueryData(missionKeys.mission(missionId), mission('paused'));
    announceMissionChanges(client, missionId, now);
    expect(center().items).toEqual([]);
    expect(center().baseline?.status).toBe('paused');
  });

  it('does nothing when the mission was not read', () => {
    center().setBaseline(missionBaseline(mission()));
    announceMissionChanges(client, missionId, now);
    expect(center().items).toEqual([]);
    expect(center().baseline?.status).toBe('active');
  });
});

describe('announceParticipationChange', () => {
  it('raises the assignment the commander made while the phone was away', () => {
    const polygonId = '00000000-0000-4000-8000-0000000000bb';
    const polygon = { id: polygonId, name: 'צפון' } as MissionPolygon;
    client.setQueryData(missionKeys.polygons(missionId), [polygon]);
    useSession.setState({ participation: own({ status: 'available' }) });
    announceParticipationChange(client, missionId, own({ polygonId }), now);
    expect(center().items).toMatchObject([{ kind: 'assignment', title: 'שובצת לפוליגון' }]);
    expect(center().items[0]?.text).toContain('צפון');
  });

  it('says nothing when nothing changed, or when the searcher ended their own activity', () => {
    useSession.setState({ participation: own() });
    announceParticipationChange(client, missionId, own(), now);
    useSession.setState({ participation: own({ status: 'assigned' }), selfFinishing: true });
    announceParticipationChange(client, missionId, own({ status: 'ended' }), now);
    expect(center().items).toEqual([]);
  });

  it('tells that the commander ended the activity', () => {
    useSession.setState({ participation: own({ status: 'assigned' }) });
    announceParticipationChange(client, missionId, own({ status: 'ended' }), now);
    expect(center().items[0]?.title).toBe('הפעילות שלך הסתיימה');
  });
});

describe('handleClosedSos', () => {
  it('handles the notification of an SOS that was closed while the phone was away, and only that', () => {
    const closed = makeSos({ status: 'closed' });
    const active = makeSos({ id: 'other', status: 'active' });
    for (const sos of [closed, active]) {
      center().add({ id: `sos-${sos.id}`, kind: 'sos', title: 't', text: 'x', href: null, occurredAt: now });
    }
    client.setQueryData(missionKeys.sos(missionId), [closed, active]);
    handleClosedSos(client, missionId);
    expect(center().read).toEqual([`sos-${closed.id}`]);
  });
});
