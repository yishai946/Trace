import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  messageCritical,
  messageNormal,
  mission,
  polygonA,
  polygonB,
  reportFinding,
  reportHazard,
  sightingA,
  sosActive,
  sosClosed,
} from '../fixtures';
import { ApiRequestError } from '../../api';
import {
  missionKeys,
  alertsUnknownSos,
  useActiveSos,
  useAssign,
  useCloseSos,
  usePendingPolygons,
  usePolygonMutations,
  useReportMutations,
  useSosList,
  useSendMessage,
  useSightingMutations,
  useUpdateMissionDetails,
} from '.';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

afterEach(() => vi.unstubAllGlobals());

describe('useSightingMutations', () => {
  it('sends one request when a save is started twice before the first settles', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(sightingA, { status: 201 })));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useSightingMutations(mission.id), { wrapper });
    const body = { position: sightingA.position, observedAt: sightingA.observedAt, source: 'witness' as const };
    const settled = vi.fn();
    act(() => {
      result.current.create(body, { onSettled: settled });
      result.current.create(body, { onSettled: settled });
    });
    await waitFor(() => expect(settled).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('sends one request when a decision is started twice, and allows the next one after it settles', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(Response.json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, { status: 500 })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useSightingMutations(mission.id), { wrapper });
    const settled = vi.fn();
    const args = { sightingId: sightingA.id, decision: 'accepted' as const };
    act(() => {
      result.current.decide(args, { onSettled: settled });
      result.current.decide(args, { onSettled: settled });
    });
    await waitFor(() => expect(settled).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledOnce();
    act(() => result.current.decide(args, { onSettled: settled }));
    await waitFor(() => expect(settled).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('usePolygonMutations', () => {
  function removeOne(reply: () => Promise<Response>) {
    vi.stubGlobal('fetch', vi.fn(reply));
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(missionKeys.polygons(mission.id), [polygonA, polygonB]);
    const { result } = renderHook(() => usePolygonMutations(mission.id), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    act(() => result.current.removeMany.mutate([polygonA.id]));
    return { result, list: () => queryClient.getQueryData(missionKeys.polygons(mission.id)) };
  }

  it('has a drawn area pending until the server answers, then lists it without reading the list again', async () => {
    let answer: (response: Response) => void = () => {};
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(missionKeys.polygons(mission.id), [polygonA]);
    const { result } = renderHook(
      () => ({ mutations: usePolygonMutations(mission.id), pending: usePendingPolygons(mission.id) }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      },
    );
    act(() => result.current.mutations.create.mutate({ geometry: polygonB.geometry }));
    await waitFor(() => expect(result.current.pending).toHaveLength(1));
    expect(result.current.pending[0]?.geometry).toEqual(polygonB.geometry);
    await act(async () => answer(Response.json(polygonB, { status: 201 })));
    await waitFor(() => expect(result.current.pending).toEqual([]));
    expect(queryClient.getQueryData(missionKeys.polygons(mission.id))).toEqual([polygonA, polygonB]);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('takes a group of areas off the list before the server answers', async () => {
    const { list } = removeOne(() => new Promise<Response>(() => {}));
    await waitFor(() => expect(list()).toEqual([polygonB]));
  });

  it('puts them back when the request fails, also with no connection to reload the list', async () => {
    const { result, list } = removeOne(() => Promise.reject(new TypeError('offline')));
    await waitFor(() => expect(result.current.removeMany.isError).toBe(true));
    expect(list()).toEqual([polygonB, polygonA]);
  });
});

describe('useSendMessage', () => {
  it('puts the sent message first, once, even after realtime added it', async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(missionKeys.messages(mission.id), [messageNormal]);
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(messageCritical, { status: 201 })));
    vi.stubGlobal('fetch', fetchMock);
    const clientWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSendMessage(mission.id), { wrapper: clientWrapper });
    const body = { target: { kind: 'mission' as const }, urgency: 'critical' as const, body: messageCritical.body };

    await act(() => result.current.mutateAsync({ missionId: mission.id, body }));
    expect(queryClient.getQueryData(missionKeys.messages(mission.id))).toEqual([messageCritical, messageNormal]);

    // Realtime delivered it before the answer: the answer must not add it again.
    await act(() => result.current.mutateAsync({ missionId: mission.id, body }));
    expect(queryClient.getQueryData(missionKeys.messages(mission.id))).toEqual([messageCritical, messageNormal]);
  });
});

describe('useReportMutations', () => {
  const key = missionKeys.reports(mission.id);
  const setup = (answer: Response) => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(key, [reportFinding, reportHazard]);
    const fetchMock = vi.fn(() => Promise.resolve(answer));
    vi.stubGlobal('fetch', fetchMock);
    const clientWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useReportMutations(mission.id), { wrapper: clientWrapper });
    return { queryClient, fetchMock, result };
  };

  it('replaces the cached report with the server answer when it is handled', async () => {
    const handled = { ...reportFinding, status: 'handled' as const };
    const { queryClient, fetchMock, result } = setup(Response.json(handled));
    await act(() => result.current.handle.mutateAsync(reportFinding.id));
    expect(queryClient.getQueryData(key)).toEqual([handled, reportHazard]);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/missions/${mission.id}/reports/${reportFinding.id}/handle`,
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('replaces the cached report with the edited one', async () => {
    const edited = { ...reportHazard, text: 'מדרון חלק מאוד' };
    const { queryClient, fetchMock, result } = setup(Response.json(edited));
    await act(() => result.current.update.mutateAsync({ reportId: reportHazard.id, text: edited.text }));
    expect(queryClient.getQueryData(key)).toEqual([reportFinding, edited]);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/missions/${mission.id}/reports/${reportHazard.id}`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ text: edited.text }) }),
    );
  });

  it('drops a deleted report from the cache', async () => {
    const { queryClient, result } = setup(new Response(null, { status: 204 }));
    await act(() => result.current.remove.mutateAsync(reportFinding.id));
    expect(queryClient.getQueryData(key)).toEqual([reportHazard]);
  });

  it('reloads the missions when the mission ended meanwhile', async () => {
    const { queryClient, result } = setup(
      Response.json({ error: { code: 'MISSION_ENDED', message: 'ended' } }, { status: 409 }),
    );
    queryClient.setQueryData(missionKeys.all, [mission]);
    await act(() => result.current.handle.mutateAsync(reportFinding.id).catch(() => undefined));
    expect(queryClient.getQueryState(missionKeys.all)?.isInvalidated).toBe(true);
  });

  it('reloads the reports when the report is already gone', async () => {
    const { queryClient, result } = setup(
      Response.json({ error: { code: 'NOT_FOUND', message: 'x' } }, { status: 404 }),
    );
    await act(() => result.current.remove.mutateAsync(reportFinding.id).catch(() => undefined));
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });
});

describe('useCloseSos', () => {
  it('posts the close and puts the closed SOS in the cached list', async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(missionKeys.sos(mission.id), [sosActive, sosClosed]);
    const closed = {
      ...sosActive,
      status: 'closed' as const,
      closedAt: '2026-10-03T14:10:00.000Z',
      closedBy: sosClosed.closedBy,
    };
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(closed)));
    vi.stubGlobal('fetch', fetchMock);
    const clientWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCloseSos(mission.id), { wrapper: clientWrapper });
    await act(() => result.current.mutateAsync({ missionId: mission.id, sosId: sosActive.id }));
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/missions/${mission.id}/sos/${sosActive.id}/close`,
      expect.objectContaining({ method: 'POST' }),
    );
    expect(queryClient.getQueryData(missionKeys.sos(mission.id))).toEqual([closed, sosClosed]);
  });
});

describe('useUpdateMissionDetails', () => {
  const setup = () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(missionKeys.timeline(mission.id), []);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json(mission))),
    );
    const clientWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useUpdateMissionDetails(mission.id), { wrapper: clientWrapper });
    return { queryClient, result };
  };
  const body = (notifySearchers: boolean) => ({
    body: { name: mission.name, missingPerson: {}, notifySearchers },
    photo: null,
  });

  it('reloads the Timeline after a details save', async () => {
    const { queryClient, result } = setup();
    await act(() => result.current.mutateAsync(body(true)));
    expect(queryClient.getQueryState(missionKeys.timeline(mission.id))?.isInvalidated).toBe(true);
  });
});

describe('useSosList', () => {
  it('asks again after a failure, until the SOS is known', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 500 }))
      .mockResolvedValue(new Response(JSON.stringify([sosActive])));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const noRetry = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      );
      const { result } = renderHook(() => useSosList(mission.id), { wrapper: noRetry });
      await waitFor(() => expect(result.current.isError).toBe(true));
      await act(() => vi.advanceTimersByTimeAsync(11_000));
      await waitFor(() => expect(result.current.data).toEqual([sosActive]));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('alertsUnknownSos', () => {
  it('alerts a failure the server answered with, not a missing connection', () => {
    const offline = new ApiRequestError(0, 'NETWORK_ERROR', 'The server is not reachable');
    const failed = new ApiRequestError(500, 'INTERNAL_ERROR', 'API responded 500');
    expect(alertsUnknownSos({ isError: true, error: failed })).toBe(true);
    expect(alertsUnknownSos({ isError: true, error: offline })).toBe(false);
    expect(alertsUnknownSos({ isError: false, error: null })).toBe(false);
  });
});

describe('useActiveSos', () => {
  it('reads the active SOS across the commander’s missions', async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(Response.json([sosActive])));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useActiveSos(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([sosActive]));
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/sos/active');
  });
});

describe('useAssign', () => {
  it('reads the searchers again when the server refuses, so the row shows why', async () => {
    const refusal = { error: { code: 'SEARCHER_OFFLINE', message: 'offline' } };
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json(refusal, { status: 409 }))),
    );
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    const { result } = renderHook(() => useAssign(mission.id), { wrapper });

    act(() => result.current.mutate({ missionId: mission.id, participantId: 'p', polygonId: 'q' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: missionKeys.participants(mission.id) });
    invalidate.mockRestore();
  });
});
