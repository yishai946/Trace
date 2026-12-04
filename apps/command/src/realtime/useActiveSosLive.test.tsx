import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Sos } from '@trace/schemas';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sosActive, sosClosed } from '../mission/fixtures';
import { missionKeys } from '../mission/missionQueries';
import { FakeSocket } from './fixtures';
import { useActiveSosLive } from './useActiveSosLive';

const sockets: FakeSocket[] = [];
vi.mock('socket.io-client', () => ({
  io: () => {
    const socket = new FakeSocket();
    sockets.push(socket);
    return socket;
  },
}));

const setup = () => {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  renderHook(() => useActiveSosLive(), { wrapper });
  const socket = sockets[0];
  if (!socket) throw new Error('no socket');
  const cached = () => queryClient.getQueryData<Sos[]>(missionKeys.activeSos);
  return { queryClient, socket, cached };
};
const saved = (sos: Sos) => ({ type: 'sos.saved', missionId: sos.missionId, sos });

describe('useActiveSosLive', () => {
  beforeEach(() => (sockets.length = 0));

  it('puts an SOS that arrives live into the active list, newest first, once', () => {
    const { socket, queryClient, cached } = setup();
    queryClient.setQueryData<Sos[]>(missionKeys.activeSos, []);
    act(() => socket.fire('mission:event', saved(sosActive)));
    act(() => socket.fire('mission:event', saved(sosActive)));
    expect(cached()).toEqual([sosActive]);
  });

  it('takes a closed SOS out of the list', () => {
    const { socket, queryClient, cached } = setup();
    queryClient.setQueryData<Sos[]>(missionKeys.activeSos, [sosActive]);
    act(() => socket.fire('mission:event', saved({ ...sosClosed, id: sosActive.id })));
    expect(cached()).toEqual([]);
  });

  it('ignores other events and malformed ones', () => {
    const { socket, queryClient, cached } = setup();
    queryClient.setQueryData<Sos[]>(missionKeys.activeSos, []);
    act(() => socket.fire('mission:event', { type: 'participant.moved' }));
    act(() => socket.fire('mission:event', 'nonsense'));
    expect(cached()).toEqual([]);
  });

  it('reads the list again after it connected, since events sent while away are not replayed', () => {
    const { socket, queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    act(() => socket.fire('connect'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: missionKeys.activeSos });
  });

  it('disconnects when the console closes', () => {
    const queryClient = new QueryClient();
    const { unmount } = renderHook(() => useActiveSosLive(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    unmount();
    expect(sockets[0]?.disconnected).toBe(true);
  });
});
