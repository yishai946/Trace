import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import type { JoinMissionAck, Mission, MissionPolygon, OwnParticipation, Sos } from '@trace/schemas';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMissionLive } from '.';
import { missionKeys } from '../mission/queries';
import { useNotificationCenter } from '../notifications/center';
import { missionBaseline } from '../notifications/missed';
import { forgetRestored } from '../notifications/persistence';
import { makeSos } from '../sos/fixtures';
import { useSession } from '../state/session';

vi.mock('../tracking', () => ({ syncOutbox: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../offline/store', () => ({
  clearOfflinePackages: vi.fn().mockResolvedValue(undefined),
  refreshStep: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../offline/refreshPackage', () => ({ requestOfflineRefresh: vi.fn().mockResolvedValue(undefined) }));

type Handler = (...args: never[]) => void;
class FakeSocket {
  handlers = new Map<string, Handler[]>();
  joins: ((result: JoinMissionAck) => void)[] = [];
  on(name: string, handler: Handler) {
    this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
    return this;
  }
  emit(_name: string, _payload: unknown, ack: (result: JoinMissionAck) => void) {
    this.joins.push(ack);
    return this;
  }
  connect() {
    return this;
  }
  disconnect() {
    return this;
  }
  fire(name: string) {
    for (const handler of this.handlers.get(name) ?? []) (handler as () => void)();
  }
}
const sockets = vi.hoisted(() => [] as unknown[]);
vi.mock('socket.io-client', () => ({
  io: () => {
    const socket = new FakeSocket();
    sockets.push(socket);
    return socket;
  },
}));

const missionId = '00000000-0000-4000-8000-000000000001';
const ownId = '00000000-0000-4000-8000-000000000002';
const polygonId = '00000000-0000-4000-8000-0000000000a1';
const before: Mission = {
  id: missionId,
  name: 'מסע',
  status: 'active',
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
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
};
const own: OwnParticipation = { id: ownId, callsign: 7, status: 'assigned', polygonId, taskStatus: 'searching' };

const polygon = (x: number): MissionPolygon => ({
  id: polygonId,
  missionId,
  name: 'A',
  status: 'active',
  coverage: null,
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

/** Joins the mission with the server answering the refetches as given. */
async function joinWith(answers: {
  mission: Mission;
  participation: OwnParticipation;
  sos?: Sos[];
  polygons?: MissionPolygon[];
}) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(missionKeys.mission(missionId), before);
  queryClient.setQueryData(missionKeys.polygons(missionId), []);
  // The mission screen watches the mission, so it is refetched after a join.
  new QueryObserver(queryClient, {
    queryKey: missionKeys.mission(missionId),
    queryFn: async () => answers.mission,
    staleTime: Infinity,
  }).subscribe(() => undefined);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = url.endsWith('/sos')
        ? (answers.sos ?? [])
        : url.endsWith('/polygons')
          ? (answers.polygons ?? [])
          : answers.participation;
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    }),
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  renderHook(() => useMissionLive(), { wrapper });
  const socket = sockets.at(-1) as FakeSocket;
  await act(async () => {
    socket.fire('connect');
    socket.joins.at(-1)?.({ ok: true });
  });
  return { queryClient, socket };
}
const titles = () => useNotificationCenter.getState().items.map((n) => n.title);

describe('what happened while the phone was away, told after the join', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sockets.length = 0;
    forgetRestored();
    useNotificationCenter.setState(useNotificationCenter.getInitialState());
    useNotificationCenter.getState().setBaseline(missionBaseline(before));
    useSession.setState({
      ...useSession.getInitialState(),
      token: 't1',
      restored: true,
      missionId,
      participation: own,
    });
  });

  it('raises a pause of the mission', async () => {
    await joinWith({ mission: { ...before, status: 'paused' }, participation: own });
    await vi.waitFor(() => expect(titles()).toEqual(['המסע הושהה']));
  });

  it('raises a new LKP', async () => {
    const lkp = {
      position: { type: 'Point' as const, coordinates: [35.2, 31.7] as [number, number] },
      observedAt: '2026-11-06T11:00:00.000Z',
    };
    await joinWith({ mission: { ...before, lkp }, participation: own });
    await vi.waitFor(() => expect(titles()).toEqual(['ה-LKP עודכן']));
  });

  it('raises the end of the searcher by the commander, once the answer is in', async () => {
    await joinWith({ mission: before, participation: { ...own, status: 'ended' } });
    await vi.waitFor(() => expect(titles()).toEqual(['הפעילות שלך הסתיימה']));
    expect(useSession.getState().participation?.status).toBe('ended');
  });

  const knowBoundary = (x: number) =>
    useNotificationCenter.getState().setBoundary({ polygonId, geometry: JSON.stringify(polygon(x).geometry) });

  it('raises a new boundary of the own polygon, and puts it on the map', async () => {
    knowBoundary(35);
    const { queryClient } = await joinWith({ mission: before, participation: own, polygons: [polygon(35.5)] });
    await vi.waitFor(() => expect(titles()).toEqual(['גבול הפוליגון שלך עודכן']));
    expect(queryClient.getQueryData(missionKeys.polygons(missionId))).toEqual([polygon(35.5)]);
  });

  it('does not repeat a boundary that was already known, and remembers the one it read first', async () => {
    await joinWith({ mission: before, participation: own, polygons: [polygon(35)] });
    await vi.waitFor(() => expect(useNotificationCenter.getState().boundary?.polygonId).toBe(polygonId));
    expect(titles()).toEqual([]);
  });

  it('raises nothing about the boundary after a move to another polygon', async () => {
    useNotificationCenter.getState().setBoundary({ polygonId: 'other', geometry: '{}' });
    await joinWith({ mission: before, participation: own, polygons: [polygon(35)] });
    await vi.waitFor(() => expect(useNotificationCenter.getState().boundary?.polygonId).toBe(polygonId));
    expect(titles()).toEqual([]);
  });

  it('raises nothing when nothing changed', async () => {
    await joinWith({ mission: before, participation: own });
    await vi.waitFor(() => expect(useSession.getState().participation).toEqual(own));
    expect(titles()).toEqual([]);
  });

  it('marks an SOS closed while away as handled, with no SOS screen open', async () => {
    const closed = makeSos({ status: 'closed' });
    useNotificationCenter.getState().add({
      id: `sos-${closed.id}`,
      kind: 'sos',
      title: 't',
      text: 'x',
      href: null,
      occurredAt: '2026-11-06T10:00:00.000Z',
    });
    await joinWith({ mission: before, participation: own, sos: [closed] });
    await vi.waitFor(() => expect(useNotificationCenter.getState().read).toEqual([`sos-${closed.id}`]));
  });
});
