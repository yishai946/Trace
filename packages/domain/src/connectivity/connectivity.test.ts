import { describe, expect, it } from 'vitest';
import { isOutOfReach, isSearcherOffline, latestUpdateAt, OFFLINE_AFTER_MS } from '.';

const now = new Date('2026-11-23T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('isOutOfReach', () => {
  it('is online while the live connection is open, whatever the last update', () => {
    expect(isOutOfReach({ connected: true, lastUpdateAt: ago(OFFLINE_AFTER_MS * 10), now })).toBe(false);
    expect(isOutOfReach({ connected: true, lastUpdateAt: null, now })).toBe(false);
  });

  it('is online without a connection when the last update is within the threshold', () => {
    expect(isOutOfReach({ connected: false, lastUpdateAt: ago(OFFLINE_AFTER_MS), now })).toBe(false);
    expect(isOutOfReach({ connected: false, lastUpdateAt: ago(1000), now })).toBe(false);
  });

  it('is offline without a connection once the last update is older than the threshold', () => {
    expect(isOutOfReach({ connected: false, lastUpdateAt: ago(OFFLINE_AFTER_MS + 1), now })).toBe(true);
  });

  it('is offline without a connection and without any update', () => {
    expect(isOutOfReach({ connected: false, lastUpdateAt: null, now })).toBe(true);
  });

  it('treats an update dated in the future as fresh', () => {
    expect(isOutOfReach({ connected: false, lastUpdateAt: new Date(now.getTime() + 5000), now })).toBe(false);
  });
});

describe('isSearcherOffline', () => {
  const silent = { connected: false, lastUpdateAt: ago(OFFLINE_AFTER_MS + 1), now };

  it('is offline when out of reach in the middle of a search', () => {
    expect(isSearcherOffline({ ...silent, taskStatus: 'searching' })).toBe(true);
    expect(isSearcherOffline({ ...silent, connected: true, taskStatus: 'searching' })).toBe(false);
  });

  it.each(['ready', 'paused', 'finished', null] as const)('is not offline outside a search (task %s)', (taskStatus) => {
    expect(isSearcherOffline({ ...silent, taskStatus })).toBe(false);
  });
});

describe('latestUpdateAt', () => {
  it('returns the newest of the given times, ignoring missing ones', () => {
    const older = ago(5000);
    const newer = ago(1000);
    expect(latestUpdateAt([older, null, newer])).toEqual(newer);
  });

  it('returns null when there is none', () => {
    expect(latestUpdateAt([null, null])).toBeNull();
    expect(latestUpdateAt([])).toBeNull();
  });
});
