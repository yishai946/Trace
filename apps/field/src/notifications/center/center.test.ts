import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_NOTIFICATIONS, unreadCount, useNotificationCenter, type FieldNotification } from '.';

const note = (id: string, occurredAt = '2026-01-01T10:00:00.000Z'): FieldNotification => ({
  id,
  kind: 'message',
  title: `t-${id}`,
  text: 'x',
  href: null,
  occurredAt,
});

const state = () => useNotificationCenter.getState();

beforeEach(() => useNotificationCenter.setState(useNotificationCenter.getInitialState()));

describe('useNotificationCenter', () => {
  it('lists the newest first and keeps each id once', () => {
    state().add(note('a'));
    state().add(note('b'));
    state().add(note('a'));
    expect(state().items.map((n) => n.id)).toEqual(['b', 'a']);
  });

  it('counts the unread and marks one or all as read', () => {
    state().add(note('a'));
    state().add(note('b'));
    expect(unreadCount(state())).toBe(2);
    state().markRead('a');
    expect(unreadCount(state())).toBe(1);
    state().markRead('a');
    expect(state().read).toEqual(['a']);
    state().markAllRead();
    expect(unreadCount(state())).toBe(0);
  });

  it('keeps only the newest ones and forgets the read marks of the dropped', () => {
    for (let i = 0; i < MAX_NOTIFICATIONS + 5; i += 1) state().add(note(`n${i}`));
    state().markRead('n0');
    expect(state().items).toHaveLength(MAX_NOTIFICATIONS);
    expect(state().items[0]?.id).toBe(`n${MAX_NOTIFICATIONS + 4}`);
    state().add(note('last'));
    expect(state().read).toEqual([]);
  });

  it('forgets everything when the mission changes', () => {
    state().add(note('a'));
    state().markRead('a');
    state().clearMission();
    expect(state().items).toEqual([]);
    expect(state().read).toEqual([]);
  });
});
