import { describe, expect, it } from 'vitest';
import { readStoredEvent } from './timeline.legacy';

const base = {
  id: '00000000-0000-4000-8000-000000000001',
  missionId: '00000000-0000-4000-8000-000000000002',
  occurredAt: '2026-12-01T10:00:00.000Z',
  actor: { kind: 'system' },
  subject: { kind: 'mission', id: '00000000-0000-4000-8000-000000000002', label: 'מסע', callsign: null },
};

describe('readStoredEvent', () => {
  it('drops the retired experience field from an old profile change', () => {
    const event = readStoredEvent({
      ...base,
      type: 'mission.profile_changed',
      details: { fields: ['lpbCategory', 'terrainType', 'experience'] },
    });
    expect(event?.details).toEqual({ fields: ['lpbCategory', 'terrainType'] });
  });

  it('skips an event that named only retired fields', () => {
    const event = readStoredEvent({
      ...base,
      type: 'mission.profile_suggested',
      details: { fields: ['experience'] },
    });
    expect(event).toBeNull();
  });

  it('skips an event that is not valid at all', () => {
    expect(readStoredEvent({ ...base, type: 'nonsense', details: {} })).toBeNull();
  });
});
