import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mission, participants, sosActive } from '../../mission/fixtures';
import { missionKeys } from '../../mission/missionQueries';
import { useEndLocated } from './useEndLocated';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
const located = {
  position: { type: 'Point' as const, coordinates: [35.1, 31.7] as [number, number] },
  locatedAt: '2026-10-03T13:05:00+03:00',
  note: '',
};

function setup(inField: boolean, cached = true, sos: unknown[] = []) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const list = participants.map((p, i) => ({
    ...p,
    status: i === 0 && inField ? ('assigned' as const) : ('ended' as const),
  }));
  if (cached) queryClient.setQueryData(missionKeys.participants(mission.id), list);
  const urls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (String(url).endsWith('/sos')) return json(sos);
      urls.push(String(url));
      if (String(url).endsWith('/participants')) return json(list);
      if (String(url).includes('/end')) {
        const id = String(url).split('/participants/')[1]?.split('/')[0];
        return json({ ...participants.find((p) => p.id === id), status: 'ended' });
      }
      return json({ ...mission, status: 'ended_located' });
    }),
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { urls, ...renderHook(() => useEndLocated(mission, true), { wrapper }) };
}

afterEach(() => vi.unstubAllGlobals());

describe('useEndLocated: searchers in the field (decision 102)', () => {
  it('lists who has not ended their activity by name', () => {
    const { result } = setup(true);
    expect(result.current.inField).toEqual([participants[0]?.name]);
  });

  it('ends their activity first, then the mission', async () => {
    const { result, urls } = setup(true);
    act(() => result.current.end(located));
    await waitFor(() => expect(urls.some((u) => u.endsWith('/end-located'))).toBe(true));
    expect(urls[0]).toContain(`/participants/${participants[0]?.id}/end`);
  });

  it('fetches the searchers first when the list has not loaded yet, never assuming nobody is in the field', async () => {
    const { result, urls } = setup(true, false);
    act(() => result.current.end(located));
    await waitFor(() => expect(urls.some((u) => u.endsWith('/end-located'))).toBe(true));
    expect(urls.findIndex((u) => u.includes('/end-located'))).toBeGreaterThan(
      urls.findIndex((u) => u.includes(`/participants/${participants[0]?.id}/end`)),
    );
  });

  it('ends nobody while an SOS is active: the server would refuse the end (#800)', async () => {
    const { result, urls } = setup(true, true, [sosActive]);
    act(() => result.current.end(located));
    await waitFor(() => expect(result.current.sosActive).toEqual([sosActive.sender.name]));
    expect(urls).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('forgets the chosen way while an SOS is active, so a map click sets no found spot afterwards', async () => {
    const sos = [{ ...sosActive }];
    const { result } = setup(false, true, sos);
    act(() => result.current.setWay('located'));
    await waitFor(() => expect(result.current.sosActive).toHaveLength(1));
    await waitFor(() => expect(result.current.placesOnMap).toBe(false));
  });

  it('ends the mission at once when nobody is in the field', async () => {
    const { result, urls } = setup(false);
    expect(result.current.inField).toEqual([]);
    act(() => result.current.end(located));
    await waitFor(() => expect(urls).toHaveLength(1));
    expect(urls[0]).toMatch(/\/end-located$/);
  });
});
