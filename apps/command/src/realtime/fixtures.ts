import type { JoinMissionAck } from '@trace/schemas';

type Handler = (...args: never[]) => void;

/** Stands in for a Socket.IO client in tests: the test fires its events and answers its joins. */
export class FakeSocket {
  handlers = new Map<string, Handler[]>();
  joins: { missionId: string; ack: (result: JoinMissionAck) => void }[] = [];
  disconnected = false;
  connects = 0;
  /** False once the server turned the connection down: Socket.IO then does not retry by itself. */
  active = false;

  on(name: string, handler: Handler) {
    this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
    return this;
  }
  emit(name: string, payload: { missionId: string }, ack: (result: JoinMissionAck) => void) {
    if (name === 'mission:join') this.joins.push({ missionId: payload.missionId, ack });
    return this;
  }
  connect() {
    this.connects++;
    return this;
  }
  disconnect() {
    this.disconnected = true;
    return this;
  }
  fire(name: string, ...args: unknown[]) {
    for (const handler of this.handlers.get(name) ?? []) (handler as (...a: unknown[]) => void)(...args);
  }
}
