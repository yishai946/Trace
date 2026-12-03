import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mission, participants } from '../fixtures';
import { useParticipantTracks } from '.';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

afterEach(() => vi.unstubAllGlobals());

describe('useParticipantTracks', () => {
  const [dana, michal] = participants;
  const point = { position: [35.1, 31.7], recordedAt: '2026-10-03T12:00:00.000Z', accuracy: 5, context: 'search' };

  it('collects the routes that loaded by participant and leaves out the one that failed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes(dana!.id)
            ? Response.json({ participantId: dana!.id, points: [point] })
            : Response.json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, { status: 500 }),
        ),
      ),
    );
    const { result } = renderHook(() => useParticipantTracks(mission.id, [dana!.id, michal!.id]), { wrapper });
    await waitFor(() => expect(result.current.get(dana!.id)).toHaveLength(1));
    expect(result.current.has(michal!.id)).toBe(false);
  });

  it('asks for nothing without participants', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useParticipantTracks(mission.id, []), { wrapper });
    expect(result.current.size).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
