import type { OwnScanRoute, ScanRoute } from '@trace/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { OwnScanRoute as OwnScanRouteSchema } from '@trace/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadStep, saveStep } from '../../offline/store';
import { useSession } from '../../state/session';
import { applyScanRouteEvent, ownScanRouteKey, toMapScanRoutes, useOwnScanRoute } from '.';

const missionId = '00000000-0000-4000-8000-000000000001';
const polygonId = '00000000-0000-4000-8000-0000000000a1';
const route: ScanRoute = {
  participantId: '00000000-0000-4000-8000-000000000004',
  route: {
    type: 'MultiLineString',
    coordinates: [
      [
        [35.1, 31.7],
        [35.1, 31.71],
      ],
    ],
  },
  walkSeconds: 600,
  lengthMeters: 1100,
  meanGradePercent: 4,
};
const own = (stale: boolean): OwnScanRoute => ({ route: { polygonId, stale, route } });

describe('toMapScanRoutes', () => {
  it("draws the searcher's route over their polygon with their callsign, dashed once stale", () => {
    const assigned = { polygonId, callsign: 7 };
    const [ahead] = toMapScanRoutes(own(false), assigned);
    expect(ahead).toMatchObject({ participantId: route.participantId, callsign: 7, draft: false, walked: false });
    expect(ahead?.lines[0]?.[0]).toEqual([35.1, 31.7]);
    expect(ahead?.lines[0]?.at(-1)).toEqual([35.1, 31.71]);
    expect(toMapScanRoutes(own(true), assigned)[0]?.draft).toBe(true);
  });

  it('draws the part the searcher walked apart from the rest (#606)', () => {
    // The first fifth of the route, walked along it.
    const walk: [number, number][] = Array.from({ length: 21 }, (_, i) => [35.1, 31.7 + i * 0.0001]);
    const routes = toMapScanRoutes(own(false), { polygonId, callsign: 7 }, walk);
    expect(routes.map((r) => r.walked)).toEqual([true, false]);
    expect(routes[0]?.lines[0]?.[0]).toEqual([35.1, 31.7]);
    expect(routes[1]?.lines[0]?.at(-1)).toEqual([35.1, 31.71]);
  });

  it('draws nothing without a route, without an assignment, or for a polygon the searcher left', () => {
    expect(toMapScanRoutes(undefined, { polygonId, callsign: 7 })).toEqual([]);
    expect(toMapScanRoutes({ route: null }, { polygonId, callsign: 7 })).toEqual([]);
    expect(toMapScanRoutes(own(false), null)).toEqual([]);
    expect(toMapScanRoutes(own(false), { polygonId: missionId, callsign: 7 })).toEqual([]);
  });
});

describe('applyScanRouteEvent', () => {
  it('takes a new route at once, over a read still in flight', async () => {
    const queryClient = new QueryClient();
    let answer: (value: OwnScanRoute) => void = () => undefined;
    const read = queryClient.fetchQuery({
      queryKey: ownScanRouteKey(missionId),
      queryFn: () => new Promise<OwnScanRoute>((resolve) => (answer = resolve)),
    });
    applyScanRouteEvent(queryClient, {
      type: 'scan-route.assigned',
      missionId,
      searcherId: missionId,
      polygonId,
      route,
    });
    expect(queryClient.getQueryData(ownScanRouteKey(missionId))).toEqual(own(false));
    answer({ route: null });
    await read.catch(() => undefined);
    expect(queryClient.getQueryData(ownScanRouteKey(missionId))).toEqual(own(false));
  });

  it('reads the route again after a new boundary, which can make it stale', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(ownScanRouteKey(missionId), own(false));
    applyScanRouteEvent(queryClient, { type: 'polygon.deleted', missionId, polygonId });
    expect(queryClient.getQueryState(ownScanRouteKey(missionId))?.isInvalidated).toBe(false);
    applyScanRouteEvent(queryClient, {
      type: 'polygon.saved',
      missionId,
      polygon: {
        id: polygonId,
        missionId,
        name: 'ואדי',
        status: 'active',
        coverage: null,
        activeSearchers: 1,
        geometry: { type: 'Polygon', coordinates: [] },
        createdAt: '2026-12-23T20:00:00.000Z',
        updatedAt: '2026-12-23T20:00:00.000Z',
      },
    });
    expect(queryClient.getQueryState(ownScanRouteKey(missionId))?.isInvalidated).toBe(true);
  });

  it('marks the route stale when another searcher joins or leaves its polygon', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(ownScanRouteKey(missionId), own(false));
    const stale = { type: 'scan-route.stale' as const, missionId, searcherId: missionId };
    applyScanRouteEvent(queryClient, { ...stale, polygonId: missionId });
    expect(queryClient.getQueryData(ownScanRouteKey(missionId))).toEqual(own(false));
    applyScanRouteEvent(queryClient, { ...stale, polygonId });
    expect(queryClient.getQueryData(ownScanRouteKey(missionId))).toEqual(own(true));
  });

  describe('after a change of the own participation', () => {
    const participation = {
      id: route.participantId,
      callsign: 7,
      status: 'assigned' as const,
      polygonId,
      taskStatus: 'ready' as const,
    };
    beforeEach(() => useSession.setState({ participation }));

    const update = (change: object) => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(ownScanRouteKey(missionId), own(false));
      const participant = {
        ...participation,
        searcherId: missionId,
        name: 'דנה',
        phone: '+972500000000',
        position: null,
        positionAt: null,
        lastUpdateAt: null,
        offline: false,
        gpsUnavailableSince: null,
        battery: null,
        fieldProfile: null,
        ...change,
      };
      applyScanRouteEvent(queryClient, { type: 'participant.updated', missionId, participant });
      return queryClient.getQueryState(ownScanRouteKey(missionId))?.isInvalidated;
    };

    it('reads the route again after a move or an end', () => {
      expect(update({ polygonId: missionId })).toBe(true);
      expect(update({ status: 'ended' })).toBe(true);
    });

    it('keeps it after a task status change', () => {
      expect(update({ taskStatus: 'searching' })).toBe(false);
    });
  });
});

describe('useOwnScanRoute', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
  beforeEach(() => useSession.setState({ token: 'tok', missionId, participation: null }));
  afterEach(() => vi.unstubAllGlobals());

  it('saves the route on the phone whenever it is read (#696)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(own(false))),
    );
    const { result } = renderHook(() => useOwnScanRoute(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(own(false)));
    await waitFor(async () => expect(await loadStep(missionId, 'scanRoute', OwnScanRouteSchema)).toEqual(own(false)));
  });

  it('shows the saved route when the server cannot be reached, as possibly out of date (#696)', async () => {
    await saveStep(missionId, 'scanRoute', { json: own(true) });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Network request failed'))),
    );
    const { result } = renderHook(() => useOwnScanRoute(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(own(true)));
    await waitFor(() => expect(result.current.notUpToDate).toBe(true));
  });
});
