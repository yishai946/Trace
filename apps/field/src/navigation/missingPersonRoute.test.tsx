import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MissingPersonScreen from '../app/(mission)/missing-person';
import { useMapFocus } from '../components/MissionMap/mapFocus';
import { missionKeys } from '../mission/queries';
import { applyEvent } from '../realtime';
import { useSession } from '../state/session';
import { TestProviders } from '../test/providers';

vi.mock('../tracking', () => ({ syncOutbox: vi.fn().mockResolvedValue(undefined) }));
const router = vi.hoisted(() => ({ push: vi.fn(), navigate: vi.fn() }));
vi.mock('expo-router', () => ({
  useRouter: () => router,
  Redirect: ({ href }: { href: string }) => <p>{`redirect ${href}`}</p>,
}));

const missionId = '00000000-0000-4000-8000-000000000001';
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true, missionId }));
afterEach(() => vi.unstubAllGlobals());

const mission: Mission = {
  id: missionId,
  name: 'מסע 0412',
  status: 'active',
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם אברהם',
    age: 74,
    disappearedAt: null,
    description: 'מעיל חום',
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
const point = { type: 'Point' as const, coordinates: [35.14, 31.77] as [number, number] };

describe('the missing person route', () => {
  it('goes back to the map when the searcher is in no mission', () => {
    useSession.setState({ missionId: null });
    render(<MissingPersonScreen />, { wrapper: TestProviders });
    expect(screen.getByText('redirect /map')).toBeInTheDocument();
  });

  describe('from the field (#1139)', () => {
    const showWith = (status: 'assigned' | 'available', missionStatus: Mission['status'] = 'active') => {
      const polygonId = status === 'assigned' ? 'a' : null;
      const taskStatus = status === 'assigned' ? 'searching' : null;
      useSession.setState({ participation: { id: 'p', callsign: 7, status, polygonId, taskStatus } });
      const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
      const lkp = { position: point, observedAt: '2026-11-06T09:00:00.000Z' };
      client.setQueryData(missionKeys.mission(missionId), { ...mission, status: missionStatus, lkp });
      vi.stubGlobal('fetch', vi.fn());
      render(<MissingPersonScreen />, {
        wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
      });
    };

    it('opens the map at the last known point, and the sighting form', () => {
      showWith('assigned');
      fireEvent.click(screen.getByRole('button', { name: 'הצג במפה' }));
      expect(useMapFocus.getState().target?.point).toEqual(point.coordinates);
      expect(router.navigate).toHaveBeenCalledWith('/map');
      fireEvent.click(screen.getByRole('button', { name: 'תצפית בנעדר' }));
      expect(router.push).toHaveBeenCalledWith('/sighting', expect.anything());
    });

    it('offers neither to a searcher who waits for a polygon, also while the mission is paused', () => {
      showWith('available', 'paused');
      expect(screen.queryByRole('button', { name: 'הצג במפה' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'תצפית בנעדר' })).toBeNull();
    });
  });

  it('offers a retry when the mission cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(500, { error: { code: 'INTERNAL_ERROR', message: 'x' } })));
    render(<MissingPersonScreen />, { wrapper: TestProviders });

    expect(await screen.findByRole('button', { name: 'נסה שוב' })).toBeInTheDocument();
  });

  it('shows details the commander changed meanwhile, without a refresh (UC-C03)', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    // The cache was filled by joining the mission, so it is fresh and nothing is fetched.
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(missionKeys.mission(missionId), mission);
    render(<MissingPersonScreen />, {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });
    expect(screen.getByText('מעיל חום')).toBeInTheDocument();

    const description = 'מעיל חום, כובע צמר אפור';
    act(() =>
      applyEvent(client, {
        type: 'mission.updated',
        missionId,
        mission: { ...mission, missingPerson: { ...mission.missingPerson, description } },
      }),
    );
    expect(await screen.findByText(description)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows a new LKP the commander accepted while the details are open (UC-C04)', async () => {
    const base = { ...mission, lkp: { position: point, observedAt: '2026-11-06T09:00:00.000Z' } };
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(missionKeys.mission(missionId), base);
    vi.stubGlobal('fetch', vi.fn());
    render(<MissingPersonScreen />, {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });
    const before = screen.getByText('נראה לאחרונה').parentElement?.textContent;

    act(() =>
      applyEvent(client, {
        type: 'lkp.changed',
        missionId,
        lkp: { position: point, observedAt: '2026-11-06T09:45:00.000Z' },
      }),
    );
    await waitFor(() => expect(screen.getByText('נראה לאחרונה').parentElement?.textContent).not.toBe(before));
  });

  it('keeps the new LKP when the details were being fetched while it changed (UC-C04)', async () => {
    const stale = { ...mission, lkp: { position: point, observedAt: '2026-11-06T09:00:00.000Z' } };
    const fresh = { position: point, observedAt: '2026-11-06T09:45:00.000Z' };
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise<Response>((resolve) => (answer = resolve))));
    // Opening the screen refetches the mission; the cached copy shows meanwhile.
    const client = new QueryClient();
    client.setQueryData(missionKeys.mission(missionId), stale);
    render(<MissingPersonScreen />, {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });
    const before = screen.getByText('נראה לאחרונה').parentElement?.textContent;

    act(() => applyEvent(client, { type: 'lkp.changed', missionId, lkp: fresh }));
    await act(async () => answer(json(200, stale)));

    expect(client.getQueryData<Mission>(missionKeys.mission(missionId))?.lkp).toEqual(fresh);
    await waitFor(() => expect(screen.getByText('נראה לאחרונה').parentElement?.textContent).not.toBe(before));
  });

  it('does not cancel the first fetch of a mission that is not cached when an LKP change arrives', async () => {
    const fresh = { position: point, observedAt: '2026-11-06T09:45:00.000Z' };
    const loaded = { ...mission, lkp: fresh };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, loaded)));
    const client = new QueryClient();
    render(<MissingPersonScreen />, {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });

    act(() => applyEvent(client, { type: 'lkp.changed', missionId, lkp: fresh }));

    expect(await screen.findByText('נראה לאחרונה')).toBeInTheDocument();
  });
});
