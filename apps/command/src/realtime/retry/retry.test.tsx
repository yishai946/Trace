import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMissionLive } from '..';
import { FakeSocket } from '../fixtures';
import { useActiveSosLive } from '../useActiveSosLive';
import { RETRY_MS } from '.';

const sockets: FakeSocket[] = [];
vi.mock('socket.io-client', () => ({
  io: () => {
    const socket = new FakeSocket();
    sockets.push(socket);
    return socket;
  },
}));

const missionId = '11111111-1111-4111-8111-111111111111';

function setup<T>(hook: () => T) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(hook, { wrapper });
  const socket = sockets[0];
  if (!socket) throw new Error('no socket');
  return { ...view, socket };
}
const refuseConnection = (socket: FakeSocket, message: string) =>
  act(() => socket.fire('connect_error', new Error(message)));
const wait = () => act(() => vi.advanceTimersByTime(RETRY_MS));

describe('live connections after a refusal', () => {
  beforeEach(() => {
    sockets.length = 0;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ['the mission channel', () => useMissionLive(missionId)],
    ['the SOS channel', () => useActiveSosLive()],
  ])('connects %s again after a passing server refusal', (_name, hook) => {
    const { socket } = setup(hook);
    refuseConnection(socket, 'INTERNAL_ERROR');
    expect(socket.connects).toBe(0);
    wait();
    expect(socket.connects).toBe(1);
  });

  it('leaves a signed-out session and a connection Socket.IO retries itself alone', () => {
    const { socket } = setup(() => useMissionLive(missionId));
    refuseConnection(socket, 'UNAUTHENTICATED');
    socket.active = true;
    refuseConnection(socket, 'websocket error');
    wait();
    expect(socket.connects).toBe(0);
  });

  it('joins again after a join that failed on the server, and turns live', () => {
    const { socket, result } = setup(() => useMissionLive(missionId));
    act(() => socket.fire('connect'));
    act(() => socket.joins[0]?.ack({ ok: false, code: 'INTERNAL_ERROR' }));
    expect(result.current).toBe('down');
    wait();
    act(() => socket.joins[1]?.ack({ ok: true }));
    expect(result.current).toBe('live');
  });

  it('does not join again after a refusal that stands, or after leaving the screen', () => {
    const { socket, unmount } = setup(() => useMissionLive(missionId));
    act(() => socket.fire('connect'));
    act(() => socket.joins[0]?.ack({ ok: false, code: 'NOT_FOUND' }));
    wait();
    expect(socket.joins).toHaveLength(1);
    refuseConnection(socket, 'INTERNAL_ERROR');
    unmount();
    wait();
    expect(socket.connects).toBe(0);
  });
});
