import { describe, expect, it } from 'vitest';
import { countNeedingAttention, needsAttention, upsertMessage, urgentFirst } from '.';
import { makeCritical, makeMessage } from '../fixtures';

describe('upsertMessage', () => {
  it('keeps the newest first and replaces a message with the same id', () => {
    const old = makeMessage({ sentAt: '2026-10-03T16:00:00.000Z' });
    const recent = makeMessage({ sentAt: '2026-10-03T17:00:00.000Z' });
    const read = { ...old, status: 'read' as const };
    expect(upsertMessage([old], recent)).toEqual([recent, old]);
    expect(upsertMessage([recent, old], read)).toEqual([recent, read]);
  });
});

describe('needsAttention', () => {
  it('is true for an unread message and a critical one not yet acknowledged', () => {
    expect(needsAttention(makeMessage())).toBe(true);
    expect(needsAttention(makeCritical({ status: 'read' }))).toBe(true);
  });

  it('is false once a normal message was read or a critical one acknowledged', () => {
    expect(needsAttention(makeMessage({ status: 'read' }))).toBe(false);
    expect(needsAttention(makeCritical({ status: 'acknowledged' }))).toBe(false);
  });

  it('is false for a message confirmed on this phone that the server does not know about yet', () => {
    const message = makeCritical();
    expect(needsAttention(message, { [message.id]: true })).toBe(false);
    expect(countNeedingAttention([message, makeMessage()], { [message.id]: true })).toBe(1);
  });

  it('counts the messages that need it', () => {
    expect(countNeedingAttention([makeMessage(), makeMessage({ status: 'read' }), makeCritical()])).toBe(2);
  });
});

describe('urgentFirst', () => {
  it('puts what waits for a confirmation first and keeps the order within each side', () => {
    const newest = makeMessage({ body: 'a' });
    const waiting = makeCritical({ body: 'b' });
    const confirmed = makeCritical({ body: 'c', status: 'acknowledged' });
    const oldest = makeCritical({ body: 'd', status: 'read' });
    expect(urgentFirst([newest, waiting, confirmed, oldest]).map((m) => m.body)).toEqual(['b', 'd', 'a', 'c']);
  });
});
