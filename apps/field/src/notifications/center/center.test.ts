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

  it('lists one notification when the same pause or resume arrives as several events within a minute', () => {
    state().add({ ...note('mission-paused@1'), kind: 'mission', title: 'המסע הושהה' });
    state().add({ ...note('mission-paused@2', '2026-01-01T10:00:20.000Z'), kind: 'mission', title: 'המסע הושהה' });
    state().add({ ...note('mission-paused@3', '2026-01-01T10:05:00.000Z'), kind: 'mission', title: 'המסע הושהה' });
    expect(state().items.map((n) => n.id)).toEqual(['mission-paused@3', 'mission-paused@1']);
  });

  it('lists a pause that follows a resume, even within a minute of the first pause', () => {
    state().add({ ...note('p1'), kind: 'mission', title: 'המסע הושהה' });
    state().add({ ...note('r1', '2026-01-01T10:00:10.000Z'), kind: 'mission', title: 'המסע חודש' });
    state().add({ ...note('p2', '2026-01-01T10:00:20.000Z'), kind: 'mission', title: 'המסע הושהה' });
    expect(state().items.map((n) => n.id)).toEqual(['p2', 'r1', 'p1']);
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

  it('marks a notification as handled only when it exists', () => {
    state().add(note('a'));
    state().handle('a');
    state().handle('missing');
    expect(state().read).toEqual(['a']);
  });

  it('puts the saved notifications back without doubling the ones raised meanwhile, newest first', () => {
    state().add(note('live', '2026-01-01T12:00:00.000Z'));
    state().restore({
      items: [note('old', '2026-01-01T09:00:00.000Z'), note('live', '2026-01-01T12:00:00.000Z')],
      read: ['old', 'gone'],
      baseline: { status: 'active', lkp: null },
    });
    expect(state().items.map((n) => n.id)).toEqual(['live', 'old']);
    expect(state().read).toEqual(['old']);
    expect(state().baseline).toEqual({ status: 'active', lkp: null });
  });

  it('keeps the baseline the phone already has when a saved one is restored', () => {
    state().setBaseline({ status: 'paused', lkp: null });
    state().restore({ items: [], read: [], baseline: { status: 'active', lkp: null } });
    expect(state().baseline).toEqual({ status: 'paused', lkp: null });
  });

  it('forgets the baseline with the mission', () => {
    state().setBaseline({ status: 'active', lkp: null });
    state().clearMission();
    expect(state().baseline).toBeNull();
  });
});
