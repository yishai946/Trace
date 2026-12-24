import type { MissionEvent } from '@trace/schemas';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mission, reportLocated, sightingC, sosActive, sosClosed } from '../../mission/fixtures';
import { MAX_NOTIFICATIONS, useNotificationCenter } from '.';

const missionId = mission.id;
const sos: MissionEvent = { type: 'sos.saved', missionId, sos: sosActive };
const located: MissionEvent = { type: 'report.saved', missionId, report: reportLocated };
const sighting = (n: number): MissionEvent => ({
  type: 'sighting.saved',
  missionId,
  sighting: { ...sightingC, id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, number: n },
});

function setup() {
  return renderHook((props: { popups: boolean }) => useNotificationCenter(missionId, props), {
    initialProps: { popups: true },
  });
}

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('useNotificationCenter', () => {
  it('starts empty', () => {
    const { result } = setup();
    expect(result.current.notifications).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.popups).toEqual([]);
  });

  it('lists notifications newest first, counts the unread and raises no popup for an SOS', () => {
    const { result } = setup();
    act(() => result.current.onEvent(sos));
    act(() => result.current.onEvent(located));
    expect(result.current.notifications.map((n) => n.kind)).toEqual(['located', 'sos']);
    expect(result.current.unreadCount).toBe(2);
    // The SOS has its blocking window and its alert (UC-C14): a popup would say it a third time.
    expect(result.current.popups.map((n) => n.kind)).toEqual(['located']);
  });

  it('ignores an event it already has, so a repeat or a reconnect adds nothing', () => {
    const { result } = setup();
    act(() => result.current.onEvent(sos));
    act(() => result.current.dismissPopup(`sos:${sosActive.id}`));
    act(() => result.current.onEvent(sos));
    expect(result.current.notifications).toHaveLength(1);
    expect(result.current.popups).toEqual([]);
  });

  it('ignores events that raise nothing and events of another mission', () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: 'sos.saved', missionId, sos: sosClosed }));
    act(() => result.current.onEvent({ ...sos, missionId: '99999999-9999-4999-8999-999999999999' }));
    expect(result.current.notifications).toEqual([]);
  });

  it('keeps only the newest 100', () => {
    const { result } = setup();
    for (let n = 1; n <= MAX_NOTIFICATIONS + 5; n++) act(() => result.current.onEvent(sighting(n)));
    expect(result.current.notifications).toHaveLength(MAX_NOTIFICATIONS);
    expect(result.current.notifications[0]?.title).toContain(String(MAX_NOTIFICATIONS + 5));
    expect(result.current.unreadCount).toBe(MAX_NOTIFICATIONS);
  });

  it('marks one or all as read, closing their popups', () => {
    const { result } = setup();
    act(() => result.current.onEvent(sos));
    act(() => result.current.onEvent(located));
    act(() => result.current.markRead(`sos:${sosActive.id}`));
    expect(result.current.unreadCount).toBe(1);
    expect(result.current.popups.map((n) => n.kind)).toEqual(['located']);
    act(() => result.current.markAllRead());
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.notifications.every((n) => n.read)).toBe(true);
    expect(result.current.popups).toEqual([]);
  });

  it('closes the popups showing on request, and raises none while popups are off', () => {
    const { result, rerender } = setup();
    act(() => result.current.onEvent(sos));
    act(() => result.current.closePopups());
    rerender({ popups: false });
    expect(result.current.popups).toEqual([]);
    act(() => result.current.onEvent(located));
    expect(result.current.popups).toEqual([]);
    expect(result.current.unreadCount).toBe(2);
  });

  it('keeps each mission its own', () => {
    const other = renderHook(() => useNotificationCenter('99999999-9999-4999-8999-999999999999', { popups: true }));
    expect(other.result.current.notifications).toEqual([]);
    const { result } = renderHook(() => useNotificationCenter(undefined, { popups: true }));
    act(() => result.current.onEvent(sos));
    expect(result.current.notifications).toEqual([]);
  });

  it('restores the list and the read marks after a reload of the page', () => {
    const first = setup();
    act(() => first.result.current.onEvent(sos));
    act(() => first.result.current.onEvent(located));
    act(() => first.result.current.markRead(`sos:${sosActive.id}`));
    first.unmount();
    const { result } = setup();
    expect(result.current.notifications).toHaveLength(2);
    expect(result.current.unreadCount).toBe(1);
    expect(result.current.popups).toEqual([]);
  });

  it('works when the session storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = setup();
    act(() => result.current.onEvent(sos));
    expect(result.current.unreadCount).toBe(1);
  });

  it('settles the notification of an SOS that was closed: read, no popup, still in the list as handled', () => {
    const { result } = setup();
    act(() => result.current.onEvent(sos));
    act(() =>
      result.current.onEvent({ type: 'sos.saved', missionId, sos: { ...sosActive, ...sosClosed, id: sosActive.id } }),
    );
    expect(result.current.notifications).toHaveLength(1);
    expect(result.current.notifications[0]).toMatchObject({ read: true, resolved: true });
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.popups).toEqual([]);
  });

  it('settles a located report that is handled or deleted', () => {
    const { result } = setup();
    act(() => result.current.onEvent(located));
    act(() =>
      result.current.onEvent({ type: 'report.saved', missionId, report: { ...reportLocated, status: 'handled' } }),
    );
    expect(result.current.notifications[0]).toMatchObject({ read: true, resolved: true });
    expect(result.current.popups).toEqual([]);

    const second = renderHook(() => useNotificationCenter(missionId, { popups: true }));
    act(() => second.result.current.onEvent(located));
    act(() => second.result.current.onEvent({ type: 'report.deleted', missionId, reportId: reportLocated.id }));
    expect(second.result.current.notifications[0]?.resolved).toBe(true);
    expect(second.result.current.popups).toEqual([]);
  });

  it('keeps the handled mark after a reload and ignores a settling event for a notification it never had', () => {
    const first = setup();
    act(() => first.result.current.onEvent(sos));
    act(() => first.result.current.onEvent({ type: 'sos.saved', missionId, sos: { ...sosActive, status: 'closed' } }));
    first.unmount();
    const { result } = setup();
    expect(result.current.notifications[0]?.resolved).toBe(true);
    act(() => result.current.onEvent({ type: 'report.deleted', missionId, reportId: reportLocated.id }));
    expect(result.current.notifications).toHaveLength(1);
  });
});
