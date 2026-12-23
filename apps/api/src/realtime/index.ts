import {
  JoinMissionRequest,
  REALTIME_PATH,
  type ClientToServerEvents,
  type ErrorCode,
  type MissionEvent,
  type ServerToClientEvents,
} from '@trace/schemas';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance } from 'fastify';
import { Server, type Socket } from 'socket.io';
import type { Auth } from '../auth';
import { checkMissionAccess } from '../auth/auth.access';
import { resolveSession, type Actor } from '../auth/auth.plugin';
import type { Db } from '../db';
import type { Env } from '../env';
import { AppError } from '../errors';
import { logAndReport } from '../monitoring';
import { createConnectivityWatcher } from './connectivity';

/** Sends live updates to the users connected to a mission. */
export interface Realtime {
  /**
   * `searcherIds` names the searchers who get a `sos.saved` or report event besides the commander. Other events ignore
   * it; an event that needs it and gets none reaches the commander only. `commanderId` is the mission's commander: a
   * `sos.saved` also reaches them on any connection of theirs, even one that joined no mission (UC-C14).
   */
  publish(event: MissionEvent, options?: { searcherIds?: readonly string[]; commanderId?: string }): void;
  /** The searchers whose phone holds the mission's live connection now (UC-C10 connectivity). */
  connectedSearcherIds(missionId: string): Promise<ReadonlySet<string>>;
}

interface SocketData {
  actor: Actor;
}

type RealtimeSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

// Rooms per mission: everyone who joined it, its commander, and each searcher on their own.
// shortcut: rooms live in this process only; with more than one API instance, add the Socket.IO Postgres adapter.
const membersRoom = (missionId: string) => `mission:${missionId}`;
const commanderRoom = (missionId: string) => `mission:${missionId}:commander`;
/** Every connection of a commander, whichever missions it joined: for what must reach them on any screen (an SOS). */
const commanderUserRoom = (userId: string) => `commander:${userId}`;
const commanderUserRooms = (commanderId: string | undefined) => (commanderId ? [commanderUserRoom(commanderId)] : []);
const searcherRoom = (missionId: string, searcherId: string) => `mission:${missionId}:searcher:${searcherId}`;
const isSearcherRoom = (room: string) => room.includes(':searcher:');

function roomsFor(actor: Actor, missionId: string): string[] {
  if (actor.role === 'commander') return [membersRoom(missionId), commanderRoom(missionId)];
  return actor.searcherId ? [membersRoom(missionId), searcherRoom(missionId, actor.searcherId)] : [];
}

/**
 * Who gets an event. Positions and routes go only to the commander (decision 32). Sightings go only to
 * the commander: searchers see the LKP, not sightings (decisions 31, 32). An LKP change reaches every member.
 * A message and its receipts go to the commander; each recipient gets only their own copy (decision 32). Reports go
 * to the commander, the author and the searchers assigned to the report's polygon (UC-C11, UC-F11, decision 80); the
 * service passes the searchers as `searcherIds`.
 */
function audienceOf(event: MissionEvent, searcherIds: readonly string[] = [], commanderId?: string): string[] {
  // An SOS goes to the commander, the sender and the searchers it was sent to: an exception to decision 32, made on
  // purpose (decisions 98, 99). The service passes the sender and the recipients stored at activation.
  const withSearchers = () => [
    commanderRoom(event.missionId),
    ...[...new Set(searcherIds)].map((id) => searcherRoom(event.missionId, id)),
  ];
  if (event.type === 'sos.saved') return [...withSearchers(), ...commanderUserRooms(commanderId)];
  if (event.type === 'sighting.saved') return [commanderRoom(event.missionId)];
  if (event.type === 'report.saved' || event.type === 'report.deleted') return withSearchers();
  // The searcher pool is the commander's (UC-C08); searchers do not see who else joined.
  if (event.type === 'participant.joined') return [commanderRoom(event.missionId)];
  // The Timeline is the commander's (UC-C19); searchers do not get it.
  if (event.type === 'timeline.recorded') return [commanderRoom(event.missionId)];
  // Positions and route points are the commander's alone (decision 32).
  if (event.type === 'participant.moved' || event.type === 'participant.connectivity')
    return [commanderRoom(event.missionId)];
  // Assignments go to the commander and the searcher concerned (decision 32).
  if (event.type === 'participant.updated') {
    return [commanderRoom(event.missionId), searcherRoom(event.missionId, event.participant.searcherId)];
  }
  // A message with its recipients is the commander's; each recipient gets only their own copy (decision 32).
  if (event.type === 'message.sent' || event.type === 'message.receipt') return [commanderRoom(event.missionId)];
  if (event.type === 'message.received') return [searcherRoom(event.missionId, event.searcherId)];
  // All the routes of a polygon are the commander's; each searcher gets only their own (UC-C27, decision 32).
  if (event.type === 'scan-routes.saved') return [commanderRoom(event.missionId)];
  if (event.type === 'scan-route.assigned') return [searcherRoom(event.missionId, event.searcherId)];
  return [membersRoom(event.missionId)];
}

/** How often an open connection checks that its session is still valid. */
const REVALIDATE_MS = 30_000;

const UNAUTHENTICATED: ErrorCode = 'UNAUTHENTICATED';

/**
 * Serves the realtime channel on the app's HTTP server (TECH_STACK.md: Socket.IO, a room per mission). A connection
 * needs the same session as REST: Command's cookie, or Field's token in `auth: { token }`. The session is checked
 * again every `revalidateMs`, and the connection is closed once it expired or was revoked (signed out elsewhere).
 * A client joins a mission only if it may read it, with the same rules as the REST routes.
 */
export function createRealtime({
  app,
  auth,
  db,
  env,
  revalidateMs = REVALIDATE_MS,
}: {
  app: FastifyInstance;
  auth: Auth;
  db: Db;
  env: Env;
  revalidateMs?: number;
}) {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(app.server, {
    path: REALTIME_PATH,
    serveClient: false,
    cors: { origin: env.WEB_ORIGIN, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const headers = fromNodeHeaders(socket.request.headers);
      const token: unknown = socket.handshake.auth.token;
      if (typeof token === 'string') headers.set('authorization', `Bearer ${token}`);
      const session = await resolveSession({ auth, db }, headers);
      if (!session) return next(new Error(UNAUTHENTICATED));
      socket.data.actor = session.actor;
      const timer = setInterval(() => {
        resolveSession({ auth, db }, headers)
          .then((current) => {
            if (!current || current.expiresAt.getTime() <= Date.now()) socket.disconnect(true);
          })
          .catch((error: unknown) =>
            logAndReport(app.log, error, {
              source: 'realtime.session-check',
              message: 'Realtime session check failed',
            }),
          );
      }, revalidateMs);
      socket.on('disconnect', () => clearInterval(timer));
      next();
    } catch (error) {
      logAndReport(app.log, error, { source: 'realtime.sign-in', message: 'Realtime sign-in failed' });
      next(new Error('INTERNAL_ERROR'));
    }
  });

  const watcher = createConnectivityWatcher({
    db,
    connectedSearcherIds: (missionId) => realtime.connectedSearcherIds(missionId),
    publish: (event) => realtime.publish(event),
    onError: (error) =>
      logAndReport(app.log, error, { source: 'realtime.connectivity', message: 'Searcher connectivity update failed' }),
  });

  io.on('connection', (socket: RealtimeSocket) => {
    const { actor } = socket.data;
    const searcherId = actor.role === 'searcher' ? actor.searcherId : null;
    // A commander hears an SOS of any of their missions, also one they have not opened (UC-C14).
    if (actor.role === 'commander') void socket.join(commanderUserRoom(actor.userId));
    // The missions this connection joined, to tell the commander when the searcher drops off them.
    const joined = new Set<string>();

    socket.on('mission:join', async (raw, ack) => {
      if (typeof ack !== 'function') return;
      const request = JoinMissionRequest.safeParse(raw);
      if (!request.success) return ack({ ok: false, code: 'VALIDATION_ERROR' });
      const { missionId } = request.data;
      try {
        await checkMissionAccess(db, actor, missionId, 'member');
      } catch (error) {
        if (error instanceof AppError) return ack({ ok: false, code: error.code });
        logAndReport(app.log, error, { source: 'realtime.join', message: 'Realtime join failed' });
        return ack({ ok: false, code: 'INTERNAL_ERROR' });
      }
      const rooms = roomsFor(actor, missionId);
      // A searcher without a profile cannot be a member, so the access check already turned them away.
      if (rooms.length === 0) return ack({ ok: false, code: 'NOT_FOUND' });
      await socket.join(rooms);
      ack({ ok: true });
      if (searcherId) {
        joined.add(missionId);
        watcher.changed(missionId, searcherId);
      }
    });

    socket.on('mission:leave', async (raw) => {
      const request = JoinMissionRequest.safeParse(raw);
      if (!request.success) return;
      await Promise.all(roomsFor(actor, request.data.missionId).map((room) => socket.leave(room)));
      if (searcherId && joined.delete(request.data.missionId)) watcher.changed(request.data.missionId, searcherId);
    });

    socket.on('disconnect', () => {
      if (!searcherId) return;
      for (const missionId of joined) watcher.changed(missionId, searcherId);
    });
  });

  // Close open sockets first: they would otherwise keep the HTTP server from closing.
  app.addHook('preClose', async () => {
    watcher.close();
    io.disconnectSockets(true);
    io.engine.close();
  });

  const realtime: Realtime = {
    publish(event, options) {
      // A position or report received while the phone holds no connection keeps it Online for the threshold only:
      // the watcher looks again when that time is over.
      if (event.type === 'participant.moved') watcher.rearm(event.missionId, event.searcherId);
      if (event.type === 'participant.updated') watcher.rearm(event.missionId, event.participant.searcherId);
      const rooms = audienceOf(event, options?.searcherIds, options?.commanderId);
      if (event.type !== 'sos.saved') {
        io.to(rooms).emit('mission:event', event);
        return;
      }
      // The route an SOS carries is the commander's alone (decisions 32, 103): searchers get the call without it.
      const searcherRooms = rooms.filter(isSearcherRoom);
      io.to(rooms.filter((room) => !isSearcherRoom(room))).emit('mission:event', event);
      if (searcherRooms.length > 0) {
        io.to(searcherRooms).emit('mission:event', { ...event, sos: { ...event.sos, track: [] } });
      }
    },
    async connectedSearcherIds(missionId) {
      const sockets = await io.in(membersRoom(missionId)).fetchSockets();
      const ids = new Set<string>();
      for (const { data } of sockets) {
        if (data.actor.role !== 'commander' && data.actor.searcherId) ids.add(data.actor.searcherId);
      }
      return ids;
    },
  };
  return realtime;
}
