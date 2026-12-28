import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { MissionPolygon, ScanRoute, ScanRoutesProposal } from '@trace/schemas';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mission, participants, polygonA } from '../../mission/fixtures';
import { swapSearchers, useScanRoutePlan } from './useScanRoutePlan';

const [dana, omer] = participants.map((p) => ({ ...p, status: 'assigned' as const, polygonId: polygonA.id }));
const route = (participantId: string, x: number): ScanRoute => ({
  participantId,
  route: {
    type: 'MultiLineString',
    coordinates: [
      [
        [x, 31.7],
        [x, 31.71],
      ],
    ],
  },
  walkSeconds: 600,
  lengthMeters: 1100,
  meanGradePercent: 4,
});
const proposal: ScanRoutesProposal = {
  polygonId: polygonA.id,
  spacingMeters: 25,
  routes: [route(dana?.id ?? '', 35.1), route(omer?.id ?? '', 35.2)],
  blockedShare: 0,
  unknownShare: 0,
  coveredShare: 0,
};
const none = { polygonId: polygonA.id, spacingMeters: null, approvedAt: null, stale: false, routes: [] };

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const respond = (handler: (url: string, init?: RequestInit) => unknown) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(Response.json(handler(url, init))));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const both = [dana, omer].flatMap((p) => (p ? [p] : []));
const render = () =>
  renderHook(
    ({ polygon, participants: pool }) => useScanRoutePlan(mission.id, { selected: polygon, edit: null }, pool),
    { wrapper, initialProps: { polygon: polygonA, participants: both } },
  );

afterEach(() => vi.unstubAllGlobals());

describe('swapSearchers', () => {
  it('swaps the searchers of two routes and keeps the lines in place', () => {
    const swapped = swapSearchers(proposal, 0, 1);
    expect(swapped.routes.map((r) => r.participantId)).toEqual([omer?.id, dana?.id]);
    expect(swapped.routes.map((r) => r.route)).toEqual(proposal.routes.map((r) => r.route));
  });
});

describe('useScanRoutePlan', () => {
  it('makes a fresh proposal by itself once when approved routes go stale (#1049)', async () => {
    const stale = { ...none, approvedAt: '2026-12-23T20:00:00.000Z', spacingMeters: 25, stale: true };
    const fetchMock = respond((url) => (url.endsWith('/proposal') ? proposal : stale));
    const { result } = render();
    await waitFor(() => expect(result.current.draft).toEqual(proposal));
    const proposals = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/proposal')).length;
    expect(proposals()).toBe(1);
    act(() => result.current.cancel());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(proposals()).toBe(1);
  });

  it('draws a proposal dashed, sends nothing until the approval, then saves the swapped routes', async () => {
    const fetchMock = respond((url, init) => {
      if (url.endsWith('/proposal')) return proposal;
      if (init?.method === 'PUT')
        return { ...none, approvedAt: '2026-12-23T20:00:00.000Z', spacingMeters: 25, routes: [] };
      return none;
    });
    const { result } = render();
    act(() => result.current.propose());
    await waitFor(() => expect(result.current.draft).toEqual(proposal));
    expect(result.current.mapRoutes).toEqual([
      { participantId: dana?.id, callsign: dana?.callsign, lines: proposal.routes[0]?.route.coordinates, draft: true },
      { participantId: omer?.id, callsign: omer?.callsign, lines: proposal.routes[1]?.route.coordinates, draft: true },
    ]);
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);

    act(() => result.current.swap(0, 1));
    act(() => result.current.approve());
    await waitFor(() => expect(result.current.draft).toBeNull());
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    const body: unknown = JSON.parse(String(put?.[1]?.body));
    expect(body).toMatchObject({
      spacingMeters: 25,
      routes: [{ participantId: omer?.id }, { participantId: dana?.id }],
    });
  });

  it('keeps the proposal and names the Offline searcher when the approval is blocked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (url.endsWith('/proposal')) return Promise.resolve(Response.json(proposal));
        if (init?.method === 'PUT')
          return Promise.resolve(
            Response.json(
              {
                error: {
                  code: 'SEARCHER_OFFLINE',
                  message: 'offline',
                  details: { searchers: [{ participantId: omer?.id, name: 'עומר', callsign: 9 }] },
                },
              },
              { status: 409 },
            ),
          );
        return Promise.resolve(Response.json(none));
      }),
    );
    const { result } = render();
    act(() => result.current.propose());
    await waitFor(() => expect(result.current.draft).not.toBeNull());
    act(() => result.current.approve());
    await waitFor(() => expect(result.current.error).toContain('09 עומר לא מקוון'));
    expect(result.current.draft).toEqual(proposal);
  });

  it('drops the proposal once the boundary or the searchers changed', async () => {
    respond((url) => (url.endsWith('/proposal') ? proposal : none));
    const { result, rerender } = render();
    act(() => result.current.propose());
    await waitFor(() => expect(result.current.draft).not.toBeNull());
    const moved: MissionPolygon = {
      ...polygonA,
      geometry: {
        ...polygonA.geometry,
        coordinates: [
          [
            [35, 31],
            [35.1, 31],
            [35.1, 31.1],
            [35, 31],
          ],
        ],
      },
    };
    rerender({ polygon: moved, participants: both });
    expect(result.current.draft).toBeNull();
    rerender({ polygon: polygonA, participants: both.slice(0, 1) });
    expect(result.current.draft).toBeNull();
    rerender({ polygon: polygonA, participants: both });
    expect(result.current.draft).toEqual(proposal);
  });

  it('draws the approved routes solid when there is no proposal', async () => {
    respond(() => ({ ...none, approvedAt: '2026-12-23T20:00:00.000Z', spacingMeters: 25, routes: proposal.routes }));
    const { result } = render();
    await waitFor(() => expect(result.current.mapRoutes).toHaveLength(2));
    expect(result.current.mapRoutes.every((r) => r.draft === false)).toBe(true);
  });
});
