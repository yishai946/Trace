import { OFFLINE_AFTER_MS } from '@trace/domain';
import { describe, expect, it } from 'vitest';
import { locationStatus } from '.';

const now = 10_000_000;
const base = {
  tracking: true,
  taskStatus: 'searching' as const,
  offline: false,
  gpsLost: false,
  waiting: 0,
  sentAt: now - 8_000,
  now,
};

describe('locationStatus (#1138)', () => {
  it('says the location was sent and when', () => {
    expect(locationStatus(base)).toEqual({ tone: 'ok', title: 'המיקום נשלח למנהל', detail: 'לפני 8 שנ׳' });
  });

  it('warns once nothing was sent for as long as the commander waits before showing Offline', () => {
    expect(locationStatus({ ...base, sentAt: now - OFFLINE_AFTER_MS }).tone).toBe('ok');
    expect(locationStatus({ ...base, sentAt: now - OFFLINE_AFTER_MS - 1 })).toEqual({
      tone: 'warn',
      title: 'המיקום לא נשלח',
      detail: 'לאחרונה לפני 2 דק׳',
    });
  });

  it('never claims the location was sent before the first point went out', () => {
    expect(locationStatus({ ...base, sentAt: null })).toMatchObject({ tone: 'off', title: 'מתחיל לשלוח מיקום' });
  });

  it('says how many reports wait without a connection, also while not tracking', () => {
    const offline = { ...base, offline: true };
    expect(locationStatus({ ...offline, waiting: 2 })).toMatchObject({ tone: 'warn', detail: '2 דיווחים מחכים' });
    expect(locationStatus({ ...offline, waiting: 1, tracking: false }).detail).toBe('דיווח אחד מחכה');
    expect(locationStatus(offline).detail).toBe('יישלח כשהחיבור יחזור');
    expect(locationStatus({ ...offline, tracking: false })).toMatchObject({
      title: 'לא מקוון',
      detail: 'מעקב המיקום כבוי',
    });
  });

  it('says there is no GPS', () => {
    expect(locationStatus({ ...base, gpsLost: true })).toMatchObject({ tone: 'warn', detail: 'אין אות GPS' });
  });

  it.each([
    ['ready', 'מתחיל בחיפוש'],
    [null, 'מתחיל בחיפוש'],
    ['paused', 'חוזר בחידוש החיפוש'],
    ['finished', 'החיפוש הסתיים'],
  ] as const)('says tracking is off while the task is %s', (taskStatus, detail) => {
    expect(locationStatus({ ...base, tracking: false, taskStatus })).toEqual({
      tone: 'off',
      title: 'מעקב המיקום כבוי',
      detail,
    });
  });
});
