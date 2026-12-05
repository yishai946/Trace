import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useActivateSos } from '.';
import { appendRoute, clearRoute } from '../../routeLog';
import { missionKeys } from '../../mission/queries';
import { MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { makeSos } from '../fixtures';

const network = vi.hoisted(() => ({ state: { isConnected: true, isInternetReachable: true } }));
vi.mock('expo-network', () => ({ getNetworkStateAsync: vi.fn(async () => network.state) }));

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  useSession.setState({ token: 'tok', missionId: MISSION_ID });
});
afterEach(() => {
  network.state = { isConnected: true, isInternetReachable: true };
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
  useSession.setState({ token: null, missionId: null });
});

describe('useActivateSos', () => {
  it('posts the message and the location with the token and caches the SOS', async () => {
    const sos = makeSos({ message: 'נפלתי' });
    const fetch = vi.fn(async () => json(sos, 201));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useActivateSos(), { wrapper });
    const body = { message: 'נפלתי', location: null };
    result.current.mutate(body);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetch).toHaveBeenCalledWith(
      `https://api.test/api/missions/${MISSION_ID}/sos`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ ...body, track: [] }),
        headers: expect.objectContaining({ authorization: 'Bearer tok' }),
      }),
    );
    expect(client.getQueryData(missionKeys.sos(MISSION_ID))).toEqual([sos]);
  });

  it('sends the route kept on the phone with the call', async () => {
    const start = Date.now() - 60_000;
    const fix = (i: number) => ({
      coords: { latitude: 31.78, longitude: 35.13 + i * 0.0001, accuracy: 5 },
      timestamp: start + i * 10_000,
    });
    await appendRoute(MISSION_ID, [fix(0), fix(1), fix(2)]);
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => json(makeSos(), 201));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useActivateSos(), { wrapper });
    result.current.mutate({ location: null });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const sent = JSON.parse(String(fetch.mock.calls[0]?.[1].body));
    expect(sent.track).toHaveLength(3);
    expect(sent.track[0]).toEqual({ position: [35.13, 31.78], recordedAt: new Date(start).toISOString() });
    await clearRoute(MISSION_ID);
  });

  it('takes the 200 answer for an SOS that is already active without adding it twice', async () => {
    const sos = makeSos();
    client.setQueryData(missionKeys.sos(MISSION_ID), [sos]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(sos, 200)),
    );
    const { result } = renderHook(() => useActivateSos(), { wrapper });
    result.current.mutate({});
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(missionKeys.sos(MISSION_ID))).toEqual([sos]);
  });

  it('fails and leaves the list alone when the server is not reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500)),
    );
    const { result } = renderHook(() => useActivateSos(), { wrapper });
    result.current.mutate({ message: 'עזרה' });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryData(missionKeys.sos(MISSION_ID))).toBeUndefined();
  });

  it.each([
    ['no network', { isConnected: false, isInternetReachable: false }],
    ['a network without internet', { isConnected: true, isInternetReachable: false }],
  ])('fails at once with a network error and sends nothing on %s', async (_, state) => {
    network.state = state;
    const fetch = vi.fn(async () => json(makeSos(), 201));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useActivateSos(), { wrapper });
    result.current.mutate({ message: 'עזרה' });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ code: 'NETWORK_ERROR' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('is not paused when the query client thinks the phone is offline, so the searcher is told at once', async () => {
    onlineManager.setOnline(false);
    network.state = { isConnected: false, isInternetReachable: false };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(makeSos(), 201)),
    );
    const { result } = renderHook(() => useActivateSos(), { wrapper });
    result.current.mutate({});
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isPaused).toBe(false);
  });
});
