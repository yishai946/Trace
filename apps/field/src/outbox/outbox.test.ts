import { describe, expect, it, vi } from 'vitest';
import {
  clearOutbox,
  enqueue,
  flushOutbox,
  isPending,
  onOutboxChange,
  pending,
  pendingCount,
  pendingOf,
  pendingReportCount,
  markDroppedSeen,
  unseenDropped,
  wasDropped,
  droppedReason,
  type OutboxSender,
  type SendOutcome,
} from '.';
import { openDatabaseAsync } from 'expo-sqlite';

const A = 'mission-a';
const B = 'mission-b';

const sender = (send: OutboxSender['send'] = async () => 'sent', batchSize = 500): OutboxSender => ({
  batchSize,
  send: vi.fn(send),
});
const payloadsOf = (call: unknown[]) => (call[1] as { payload: unknown }[]).map((item) => item.payload);
const numbers = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

describe('enqueue and pending', () => {
  it('keeps items in the order they were added, with unique ids', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2] });
    await enqueue({ kind: 'track-point', missionId: A, payloads: [3] });
    await enqueue({ kind: 'track-point', missionId: B, payloads: [4] });

    const items = await pending();
    expect(items.map((item) => item.payload)).toEqual([1, 2, 3, 4]);
    expect(new Set(items.map((item) => item.id)).size).toBe(4);
    expect([...items.map((item) => item.id)].sort()).toEqual(items.map((item) => item.id));
    expect(items.map((item) => item.missionId)).toEqual([A, A, A, B]);
    expect(await pendingCount()).toBe(4);
  });

  it('ignores an item whose id is already there', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    const [first] = await pending();
    const db = await openDatabaseAsync('trace-outbox.db');
    await db.runAsync(
      `INSERT OR IGNORE INTO outbox (id, kind, mission_id, payload, created_at) VALUES (?, 'track-point', ?, '2', 0)`,
      first!.id,
      A,
    );
    expect(await pendingCount()).toBe(1);
  });

  it('keeps every item when several enqueues overlap', async () => {
    await Promise.all(
      [1, 2, 3, 4].map((n) => enqueue({ kind: 'track-point', missionId: A, payloads: [n * 10, n * 10 + 1] })),
    );
    expect(await pendingCount()).toBe(8);
  });

  it('keeps the ids the caller made, and ignores one that is already queued', async () => {
    const id = '0192f3a0-7b2e-7c3a-9d41-5e6f7a8b9c0d';
    await enqueue({ kind: 'sighting', missionId: A, payloads: ['first'], ids: [id] });
    await enqueue({ kind: 'sighting', missionId: A, payloads: ['again'], ids: [id] });
    expect((await pending()).map((item) => [item.id, item.payload])).toEqual([[id, 'first']]);
    expect(await pendingCount()).toBe(1);
  });

  it('counts the reports and sightings that wait, not the track points and photos (#1138)', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2, 3] });
    await enqueue({ kind: 'report', missionId: A, payloads: ['r'] });
    await enqueue({ kind: 'report-photo', missionId: A, payloads: ['p'] });
    await enqueue({ kind: 'sighting', missionId: A, payloads: ['s'] });
    expect(await pendingReportCount()).toBe(2);
  });

  it('adds nothing for an empty list', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [] });
    expect(await pendingCount()).toBe(0);
  });
});

describe('flushOutbox', () => {
  it('calls no sender when the outbox is empty', async () => {
    const track = sender();
    await flushOutbox({ 'track-point': track });
    expect(track.send).not.toHaveBeenCalled();
  });

  it('keeps items while the send is pending and deletes them after it was confirmed', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2] });
    let confirm: (outcome: SendOutcome) => void = () => undefined;
    const track = sender(() => new Promise<SendOutcome>((resolve) => (confirm = resolve)));

    const flush = flushOutbox({ 'track-point': track });
    await vi.waitFor(() => expect(track.send).toHaveBeenCalledTimes(1));
    expect(await pendingCount()).toBe(2);

    confirm('sent');
    await flush;
    expect(await pendingCount()).toBe(0);
  });

  it('sends an item added during a send in a second pass, for the caller that added it', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    let added: Promise<void> | undefined;
    const track: OutboxSender = sender(async () => {
      if (!added) {
        await enqueue({ kind: 'track-point', missionId: A, payloads: [2] });
        added = flushOutbox({ 'track-point': track });
      }
      return 'sent';
    });

    await flushOutbox({ 'track-point': track });
    await added;
    expect(vi.mocked(track.send).mock.calls.map(payloadsOf)).toEqual([[1], [2]]);
    expect(await pendingCount()).toBe(0);
  });

  it('keeps everything when the send throws, and sends in order on a later flush', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2, 3] });
    const down = sender(async () => {
      throw new Error('offline');
    });
    await flushOutbox({ 'track-point': down });
    expect(await pendingCount()).toBe(3);

    await enqueue({ kind: 'track-point', missionId: A, payloads: [4] });
    const up = sender();
    await flushOutbox({ 'track-point': up });
    expect(vi.mocked(up.send).mock.calls.map(payloadsOf)).toEqual([[1, 2, 3, 4]]);
    expect(await pendingCount()).toBe(0);
  });

  it('sends in batches of the sender size, oldest first', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: numbers(0, 1203) });
    const track = sender();
    await flushOutbox({ 'track-point': track });

    const calls = vi.mocked(track.send).mock.calls;
    expect(calls.map((call) => call[1].length)).toEqual([500, 500, 203]);
    expect(calls.flatMap(payloadsOf)).toEqual(numbers(0, 1203));
  });

  it('sends each mission on its own, and a failure leaves that mission and goes on with the others', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    await enqueue({ kind: 'track-point', missionId: B, payloads: [2] });
    await enqueue({ kind: 'track-point', missionId: A, payloads: [3] });
    const ok = sender();
    await flushOutbox({ 'track-point': ok });
    expect(vi.mocked(ok.send).mock.calls.map((call) => [call[0], payloadsOf(call)])).toEqual([
      [A, [1, 3]],
      [B, [2]],
    ]);

    await enqueue({ kind: 'track-point', missionId: A, payloads: [4] });
    await enqueue({ kind: 'track-point', missionId: B, payloads: [5] });
    const failing = sender(async () => {
      throw new Error('offline');
    });
    await flushOutbox({ 'track-point': failing });
    expect(failing.send).toHaveBeenCalledTimes(2);
    expect(await pendingCount()).toBe(2);
  });

  it('keeps the order of a failing mission and still sends the next mission', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    await enqueue({ kind: 'track-point', missionId: B, payloads: [2] });
    await enqueue({ kind: 'track-point', missionId: A, payloads: [3] });
    const mixed = sender(async (missionId) => {
      if (missionId === A) throw new Error('stalled');
      return 'sent';
    });
    await flushOutbox({ 'track-point': mixed });
    expect(vi.mocked(mixed.send).mock.calls.map((call) => [call[0], payloadsOf(call)])).toEqual([
      [A, [1, 3]],
      [B, [2]],
    ]);
    expect((await pending()).map((item) => item.payload)).toEqual([1, 3]);
  });

  it('drops all items of a mission on drop-mission and goes on with the others', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2] });
    await enqueue({ kind: 'track-point', missionId: B, payloads: [3] });
    await enqueue({ kind: 'track-point', missionId: A, payloads: [4] });
    const track = sender(async (missionId) => (missionId === A ? 'drop-mission' : 'sent'));
    await flushOutbox({ 'track-point': track });

    expect(vi.mocked(track.send).mock.calls.map((call) => call[0])).toEqual([A, B]);
    expect(await pendingCount()).toBe(0);
  });

  it('drops only the batch on drop-batch', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: numbers(0, 3) });
    const track = sender(async (_m, items) => (items[0]!.payload === 0 ? 'drop-batch' : 'sent'), 2);
    await flushOutbox({ 'track-point': track });

    expect(vi.mocked(track.send).mock.calls.map(payloadsOf)).toEqual([[0, 1], [2]]);
    expect(await pendingCount()).toBe(0);
  });

  it('runs one flush at a time: concurrent calls send each batch once', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2] });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const track = sender(async () => {
      await gate;
      return 'sent';
    });

    const first = flushOutbox({ 'track-point': track });
    const second = flushOutbox({ 'track-point': track });
    await vi.waitFor(() => expect(track.send).toHaveBeenCalledTimes(1));
    await enqueue({ kind: 'track-point', missionId: A, payloads: [3] });
    release();
    await Promise.all([first, second]);

    expect(vi.mocked(track.send).mock.calls.map(payloadsOf)).toEqual([[1, 2], [3]]);
    expect(await pendingCount()).toBe(0);
  });

  it('drops items whose stored payload cannot be read, without sending them', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    const db = await openDatabaseAsync('trace-outbox.db');
    await db.runAsync(
      `INSERT INTO outbox (id, kind, mission_id, payload, created_at) VALUES ('x', 'track-point', ?, '{broken', 0)`,
      A,
    );
    await enqueue({ kind: 'track-point', missionId: A, payloads: [2] });

    const track = sender();
    await flushOutbox({ 'track-point': track });
    expect(vi.mocked(track.send).mock.calls.map(payloadsOf)).toEqual([[1, 2]]);
    expect(await pendingCount()).toBe(0);
  });
});

describe('flushOutbox while items keep arriving', () => {
  /** A weak connection: during every send the GPS adds a point and asks for a flush, as `receiveFixes` does. */
  const slow = (report: OutboxSender = sender()) => {
    let fixes = 0;
    const track: OutboxSender = sender(async () => {
      if (fixes < 20) {
        fixes += 1;
        await enqueue({ kind: 'track-point', missionId: A, payloads: [100 + fixes] });
        void flushOutbox({ 'track-point': track, report });
      }
      return 'sent';
    });
    return track;
  };

  it('answers a caller after the items that waited when it asked were sent', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    const track = slow();

    await flushOutbox({ 'track-point': track });

    expect(track.send).toHaveBeenCalledTimes(1);
    await vi.waitFor(async () => expect(await pendingCount()).toBe(0));
  });

  it('answers a caller that came during a flush after one more pass', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    const report = sender();
    const track = slow(report);

    const first = flushOutbox({ 'track-point': track, report });
    await enqueue({ kind: 'report', missionId: A, payloads: ['r'], ids: ['r-1'] });
    await flushOutbox({ 'track-point': track, report });
    await first;

    expect(report.send).toHaveBeenCalledTimes(1);
    expect(vi.mocked(track.send).mock.calls.length).toBeLessThanOrEqual(3);
    await vi.waitFor(async () => expect(await pendingCount()).toBe(0));
  });

  it('tries a mission that failed again in the pass a later caller waits for, in order', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    let later: Promise<void> | undefined;
    const track: OutboxSender = sender(async () => {
      if (!later) {
        await enqueue({ kind: 'track-point', missionId: A, payloads: [2] });
        later = flushOutbox({ 'track-point': track });
        throw new Error('timeout');
      }
      return 'sent';
    });

    await flushOutbox({ 'track-point': track });
    await later;

    expect(vi.mocked(track.send).mock.calls.map(payloadsOf)).toEqual([[1], [1, 2]]);
  });
});

describe('flushOutbox with writes in between', () => {
  it('keeps every row added while a flush deletes', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: numbers(0, 3) });
    let added: Promise<void> | undefined;
    const s: OutboxSender = sender(async () => {
      if (!added) {
        await Promise.all([1, 2, 3].map((n) => enqueue({ kind: 'track-point', missionId: A, payloads: [100 + n] })));
        added = flushOutbox({ 'track-point': s });
      }
      return 'sent';
    }, 3);
    await flushOutbox({ 'track-point': s });
    await added;
    expect((await pending()).map((item) => item.payload)).toEqual([]);
    expect(payloadsOf(vi.mocked(s.send).mock.calls[1]!)).toEqual([101, 102, 103]);
  });

  it('keeps and skips a row whose kind has no sender', async () => {
    const db = await openDatabaseAsync('trace-outbox.db');
    await db.runAsync(
      `INSERT INTO outbox (id, kind, mission_id, payload, created_at) VALUES ('x', 'other-kind', ?, '1', 0)`,
      A,
    );
    await enqueue({ kind: 'track-point', missionId: A, payloads: [2] });
    const s = sender();
    await flushOutbox({ 'track-point': s } as never);
    expect(payloadsOf(vi.mocked(s.send).mock.calls[0]!)).toEqual([2]);
    expect(await pendingCount()).toBe(1);
    expect((await pending())[0]!.id).toBe('x');
  });
});

describe('isPending and wasDropped', () => {
  const idOf = async (n: number) => (await pending())[n]!.id;

  it('says whether an item still waits', async () => {
    await enqueue({ kind: 'sighting', missionId: A, payloads: [1] });
    const id = await idOf(0);
    expect(await isPending(id)).toBe(true);
    await flushOutbox({ sighting: sender() });
    expect(await isPending(id)).toBe(false);
    expect(wasDropped(id)).toBe(false);
  });

  it('remembers the ids of a dropped batch', async () => {
    await enqueue({ kind: 'sighting', missionId: A, payloads: [1] });
    const id = await idOf(0);
    await flushOutbox({ sighting: sender(async () => 'drop-batch', 1) });
    expect(await isPending(id)).toBe(false);
    expect(wasDropped(id)).toBe(true);
    expect(droppedReason(id)).toBe('batch');
  });

  it('remembers every id of a kind and mission dropped with drop-mission', async () => {
    await enqueue({ kind: 'sighting', missionId: A, payloads: [1, 2] });
    await enqueue({ kind: 'sighting', missionId: B, payloads: [3] });
    const [a1, a2] = [await idOf(0), await idOf(1)];
    const b1 = await idOf(2);
    await flushOutbox({ sighting: sender(async (missionId) => (missionId === A ? 'drop-mission' : 'sent'), 1) });
    expect(wasDropped(a1)).toBe(true);
    expect(droppedReason(a2)).toBe('mission');
    expect(droppedReason(b1)).toBeNull();
    expect(wasDropped(b1)).toBe(false);
  });

  it('flushes only the kinds it has a sender for', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1] });
    await enqueue({ kind: 'sighting', missionId: A, payloads: [2] });
    await flushOutbox({ sighting: sender() });
    expect((await pending()).map((item) => item.kind)).toEqual(['track-point']);
  });
});

describe('unseenDropped', () => {
  it('keeps dropped items of a kind until they are marked seen, even past the lookup memory', async () => {
    const ids = numbers(0, 205).map((n) => `r-${n}`);
    await enqueue({ kind: 'report', missionId: A, payloads: ids, ids });
    await flushOutbox({ report: sender(async () => 'drop-batch', 500) });
    const mine = () => unseenDropped('report').filter((id) => id.startsWith('r-'));
    expect(mine()).toHaveLength(205);
    markDroppedSeen(['r-0']);
    expect(mine()).toHaveLength(204);
  });
});

describe('clearOutbox', () => {
  it('forgets everything that waits', async () => {
    await enqueue({ kind: 'track-point', missionId: A, payloads: [1, 2] });
    await clearOutbox();
    expect(await pendingCount()).toBe(0);
  });
});

describe('items with their own id', () => {
  it('uses the given ids as the rows ids, and keeps one row when the same id is added twice', async () => {
    await enqueue({ kind: 'report', missionId: A, payloads: ['r1', 'r2'], ids: ['id-1', 'id-2'] });
    await enqueue({ kind: 'report', missionId: A, payloads: ['r1 again'], ids: ['id-1'] });

    const items = await pending();
    expect(items.map((item) => item.id)).toEqual(['id-1', 'id-2']);
    expect(items.map((item) => item.payload)).toEqual(['r1', 'r2']);
  });

  it('knows whether an id still waits', async () => {
    await enqueue({ kind: 'report', missionId: A, payloads: ['r1'], ids: ['id-1'] });
    expect(await isPending('id-1')).toBe(true);
    expect(await isPending('id-2')).toBe(false);
    await flushOutbox({ report: sender() });
    expect(await isPending('id-1')).toBe(false);
  });
});

describe('pendingOf', () => {
  it('lists the items of one kind and mission, oldest first', async () => {
    await enqueue({ kind: 'report', missionId: A, payloads: [1] });
    await enqueue({ kind: 'track-point', missionId: A, payloads: [2] });
    await enqueue({ kind: 'report', missionId: B, payloads: [3] });
    await enqueue({ kind: 'report', missionId: A, payloads: [4] });

    expect((await pendingOf('report', A)).map((item) => item.payload)).toEqual([1, 4]);
    expect(await pendingOf('report-photo', A)).toEqual([]);
  });
});

describe('onOutboxChange', () => {
  it('tells listeners about an enqueue, a confirmed send, a dropped mission and a clear, until unsubscribed', async () => {
    const listener = vi.fn();
    const off = onOutboxChange(listener);

    await enqueue({ kind: 'report', missionId: A, payloads: [1] });
    expect(listener).toHaveBeenCalledTimes(1);

    await flushOutbox({ report: sender() });
    expect(listener).toHaveBeenCalledTimes(2);

    await enqueue({ kind: 'report', missionId: A, payloads: [2] });
    listener.mockClear();
    await flushOutbox({ report: sender(async () => 'drop-mission') });
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    await clearOutbox();
    expect(listener).toHaveBeenCalledTimes(1);

    off();
    await enqueue({ kind: 'report', missionId: A, payloads: [3] });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('wasDropped', () => {
  it('remembers items the server refused for good, but not items it confirmed or that still wait', async () => {
    await enqueue({ kind: 'report', missionId: A, payloads: [1], ids: ['r-dropped'] });
    await enqueue({ kind: 'report', missionId: B, payloads: [2], ids: ['r-sent'] });
    await flushOutbox({ report: sender(async (missionId) => (missionId === A ? 'drop-mission' : 'sent')) });
    await enqueue({ kind: 'report', missionId: A, payloads: [3], ids: ['r-waits'] });

    expect(wasDropped('r-dropped')).toBe(true);
    expect(wasDropped('r-sent')).toBe(false);
    expect(wasDropped('r-waits')).toBe(false);
  });

  it('remembers the items of a dropped batch', async () => {
    await enqueue({ kind: 'report', missionId: A, payloads: [1], ids: ['r-batch'] });
    await flushOutbox({ report: sender(async () => 'drop-batch') });
    expect(wasDropped('r-batch')).toBe(true);
  });
});
