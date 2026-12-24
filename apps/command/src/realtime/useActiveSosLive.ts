import {
  MissionEvent,
  REALTIME_PATH,
  type ClientToServerEvents,
  type Mission,
  type ServerToClientEvents,
  type Sos,
} from '@trace/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { sessionKey } from '../auth';
import { missionKeys } from '../mission/missionQueries';
import { createRetry, reconnectLater } from './retry';

type LiveSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** The list with the SOS in it, or without it once it is closed; newest first. */
function withSos(list: Sos[] | undefined, sos: Sos): Sos[] | undefined {
  if (!list) return list;
  const others = list.filter((s) => s.id !== sos.id);
  return sos.status === 'active'
    ? [sos, ...others].sort((a, b) => Date.parse(b.activatedAt) - Date.parse(a.activatedAt))
    : others;
}

/**
 * Keeps the active SOS of all the commander's missions live (UC-C14): the server sends every `sos.saved` of their
 * missions to a connection that joined no mission. Events sent while the connection was down are not replayed, so
 * each connect reads the list again; the periodic read of `useActiveSos` stays as a fallback.
 */
export function useActiveSosLive() {
  const queryClient = useQueryClient();
  useEffect(() => {
    // Same origin: the session cookie goes with the handshake, and Vite proxies the path in development.
    const socket: LiveSocket = io({ path: REALTIME_PATH, withCredentials: true });
    const retry = createRetry();
    socket.on('connect', () => void queryClient.invalidateQueries({ queryKey: missionKeys.activeSos }));
    socket.on('mission:event', (raw) => {
      const event = MissionEvent.safeParse(raw);
      if (!event.success || event.data.type !== 'sos.saved') return;
      const { sos } = event.data;
      queryClient.setQueryData<Sos[]>(missionKeys.activeSos, (list) => withSos(list, sos));
      // A mission made elsewhere is not in the list yet: read it again so the SOS names its mission.
      const known = queryClient.getQueryData<Mission[]>(missionKeys.all)?.some((m) => m.id === sos.missionId);
      if (!known) void queryClient.invalidateQueries({ queryKey: missionKeys.all });
    });
    socket.on('disconnect', (reason) => {
      // The server closed the connection (a restart, or an expired session): check the session and connect again.
      if (reason === 'io server disconnect') {
        void queryClient.invalidateQueries({ queryKey: sessionKey });
        socket.connect();
      }
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'UNAUTHENTICATED') void queryClient.invalidateQueries({ queryKey: sessionKey });
      else reconnectLater(socket, retry);
    });
    return () => {
      retry.cancel();
      socket.disconnect();
    };
  }, [queryClient]);
}
