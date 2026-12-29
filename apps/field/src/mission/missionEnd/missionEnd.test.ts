import { STOP_REASON_LABELS } from '@trace/domain';
import { describe, expect, it } from 'vitest';
import { missionEnd } from '.';

describe('missionEnd', () => {
  it('says how the commander ended the mission, with the stop reason in words', () => {
    const stopped = { reason: 'weather', note: null, endedAt: '2026-12-29T10:00:00.000Z' } as const;
    expect(missionEnd({ status: 'ended_located', stopped: null })).toEqual({ kind: 'located' });
    expect(missionEnd({ status: 'ended_stopped', stopped })).toEqual({
      kind: 'stopped',
      reason: STOP_REASON_LABELS.weather,
    });
    expect(missionEnd({ status: 'ended_stopped', stopped: null })).toEqual({ kind: 'stopped', reason: null });
  });

  it('is null while the mission goes on, or is not loaded', () => {
    expect(missionEnd({ status: 'paused', stopped: null })).toBeNull();
    expect(missionEnd(undefined)).toBeNull();
  });
});
