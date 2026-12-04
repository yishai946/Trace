import type { MissionEvent } from '@trace/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mission, sosActive } from '../mission/fixtures';
import { FakeSocket } from './fakeSocket';
import { useMissionLive } from '.';

const sockets: FakeSocket[] = [];
vi.mock('socket.io-client', () => ({
  io: () => {
    const socket = new FakeSocket();
    sockets.push(socket);
    return socket;
  },
}));

const sos: MissionEvent = { type: 'sos.saved', missionId: mission.id, sos: sosActive };

function setup(onEvent: (event: MissionEvent) => void) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook((props: { onEvent: (event: MissionEvent) => void }) => useMissionLive(mission.id, props.onEvent), {
    wrapper,
    initialProps: { onEvent },
  });
}

describe('useMissionLive onEvent', () => {
  beforeEach(() => {
    sockets.length = 0;
  });

  it('hands each valid event of the mission to the callback', () => {
    const onEvent = vi.fn();
    setup(onEvent);
    act(() => sockets[0]?.fire('mission:event', sos));
    expect(onEvent).toHaveBeenCalledExactlyOnceWith(sos);
  });

  it('does not hand over an event of another mission or one that is not valid', () => {
    const onEvent = vi.fn();
    setup(onEvent);
    act(() => {
      sockets[0]?.fire('mission:event', { ...sos, missionId: '99999999-9999-4999-8999-999999999999' });
      sockets[0]?.fire('mission:event', { type: 'sos.saved', missionId: mission.id });
    });
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('calls the latest callback without connecting again, and still after a reconnect', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = setup(first);
    rerender({ onEvent: second });
    act(() => {
      sockets[0]?.fire('disconnect', 'transport close');
      sockets[0]?.fire('connect');
      sockets[0]?.fire('mission:event', sos);
    });
    expect(sockets).toHaveLength(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });
});
