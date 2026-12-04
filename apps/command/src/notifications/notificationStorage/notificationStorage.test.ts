import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadNotes, saveNotes } from '.';

const note = {
  id: 'sos:1',
  missionId: 'm1',
  kind: 'sos' as const,
  severity: 'critical' as const,
  title: 'SOS',
  detail: '',
  occurredAt: '2026-10-03T14:00:00.000Z',
  target: { view: 'sos' as const },
};

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('notificationStorage', () => {
  it('returns what was saved for the mission', () => {
    saveNotes('m1', { items: [note], read: ['sos:1'], resolved: ['sos:1'] });
    expect(loadNotes('m1')).toEqual({ items: [note], read: ['sos:1'], resolved: ['sos:1'] });
    expect(loadNotes('m2')).toEqual({ items: [], read: [], resolved: [] });
  });

  it('starts empty from stored text that is not valid', () => {
    window.sessionStorage.setItem('trace.notifications.m1', '{nope');
    expect(loadNotes('m1')).toEqual({ items: [], read: [], resolved: [] });
    window.sessionStorage.setItem('trace.notifications.m1', JSON.stringify({ items: 3 }));
    expect(loadNotes('m1')).toEqual({ items: [], read: [], resolved: [] });
  });

  it('works when the storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadNotes('m1')).toEqual({ items: [], read: [], resolved: [] });
    expect(() => saveNotes('m1', { items: [], read: [], resolved: [] })).not.toThrow();
  });
});
