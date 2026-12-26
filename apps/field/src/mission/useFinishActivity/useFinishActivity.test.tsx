import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { OwnParticipation } from '@trace/schemas';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFinishActivity } from '.';
import { MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';

const syncOutbox = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('../../tracking', () => ({ syncOutbox }));

const searching: OwnParticipation = {
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 4,
  status: 'assigned',
  polygonId: '00000000-0000-4000-8000-0000000000a1',
  taskStatus: 'searching',
};
const ended: OwnParticipation = { ...searching, status: 'ended', polygonId: null, taskStatus: null };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  useSession.setState({ token: 'tok', missionId: MISSION_ID, participation: searching, tracking: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  syncOutbox.mockClear();
  useSession.setState({
    token: null,
    missionId: null,
    participation: null,
    tracking: false,
    assignmentNotice: null,
    selfFinishing: false,
  });
});

describe('useFinishActivity (UC-F15)', () => {
  it('sends what the phone collected, ends the activity, stops tracking and does not say the commander removed them', async () => {
    const fetch = vi.fn(async () => json(ended));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(useSession.getState().participation?.status).toBe('ended'));
    // Twice: the second time sends what the GPS added while the first was on its way.
    expect(syncOutbox).toHaveBeenCalledTimes(2);
    expect(syncOutbox.mock.invocationCallOrder[1]).toBeLessThan(fetch.mock.invocationCallOrder[0]!);
    expect(fetch).toHaveBeenCalledWith(
      `https://api.test/api/missions/${MISSION_ID}/participation/finish-activity`,
      expect.objectContaining({ method: 'POST' }),
    );
    expect(useSession.getState().tracking).toBe(false);
    expect(useSession.getState().assignmentNotice).toBeNull();
  });

  it('marks the end as the searcher’s own while the request is on its way, so a live event does not say they were removed', async () => {
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(useSession.getState().selfFinishing).toBe(true));
    // The commander-side event for the same end arrives before the answer.
    act(() => useSession.getState().updateParticipation(ended));
    expect(useSession.getState().assignmentNotice).toBeNull();
    await act(async () => answer(json(ended)));
    await waitFor(() => expect(useSession.getState().selfFinishing).toBe(false));
    expect(useSession.getState().assignmentNotice).toBeNull();
  });

  it('forgets that it is finishing when the request fails, so a later removal is told', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, 500)),
    );
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(useSession.getState().selfFinishing).toBe(false);
    act(() => useSession.getState().updateParticipation(ended));
    expect(useSession.getState().assignmentNotice).toEqual({ kind: 'ended', polygonId: null });
  });

  it('keeps the end as the searcher’s own when the answer was lost on the network, as the server may have ended it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network down');
      }),
    );
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(result.current.error).toMatch(/אין חיבור/));
    expect(useSession.getState().selfFinishing).toBe(true);
    act(() => useSession.getState().updateParticipation(ended));
    expect(useSession.getState().assignmentNotice).toBeNull();
  });

  it('ends the mission it was confirmed in, even if the session moves to another during the flush', async () => {
    const OTHER = '00000000-0000-4000-8000-0000000000ff';
    syncOutbox.mockImplementationOnce(async () => {
      useSession.setState({ missionId: OTHER });
    });
    const fetch = vi.fn(async () => json(ended));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith(
      `https://api.test/api/missions/${MISSION_ID}/participation/finish-activity`,
      expect.anything(),
    );
    expect(useSession.getState().participation?.status).toBe('assigned');
  });

  it('sends one request for a double tap', async () => {
    const fetch = vi.fn(async () => json(ended));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => {
      result.current.finish();
      result.current.finish();
    });
    await waitFor(() => expect(useSession.getState().participation?.status).toBe('ended'));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the activity and the tracking when there is no connection, and says so', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Network request failed');
      }),
    );
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(result.current.error).toBe('אין חיבור לשרת. הפעילות לא הסתיימה, נסו שוב.'));
    expect(useSession.getState()).toMatchObject({ participation: searching, tracking: true });
  });

  it('explains a refusal in Hebrew', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: { code: 'NOT_FOUND', message: 'no' } }, 404)),
    );
    const { result } = renderHook(() => useFinishActivity(), { wrapper });
    act(() => result.current.finish());
    await waitFor(() => expect(result.current.error).toBe('הפעולה לא הושלמה. נסו שוב.'));
  });
});
