import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { baselineAfterEvent, missedMissionNotifications, missionBaseline } from '.';

const now = '2026-12-04T10:00:00.000Z';
const lkp = { position: { type: 'Point' as const, coordinates: [35.14, 31.77] as [number, number] }, observedAt: now };
const mission = (change: Partial<Mission> = {}): Mission => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'מסע',
  status: 'active',
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם',
    age: 74,
    disappearedAt: null,
    description: null,
    additionalInfo: null,
    profile: EMPTY_MISSION_PROFILE,
    photoUrl: null,
  },
  rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
  lkp,
  located: null,
  stopped: null,
  createdAt: now,
  updatedAt: now,
  ...change,
});

describe('missedMissionNotifications', () => {
  it('has nothing to say about a mission that did not change', () => {
    expect(missedMissionNotifications(missionBaseline(mission()), mission(), now)).toEqual([]);
  });

  it('has nothing to say when the phone knew nothing before', () => {
    expect(missedMissionNotifications(null, mission({ status: 'paused' }), now)).toEqual([]);
  });

  it('tells about a pause, an end and a stop that happened while the phone was away', () => {
    const baseline = missionBaseline(mission());
    for (const [status, title] of [
      ['paused', 'המסע הושהה'],
      ['ended_located', 'המסע הסתיים: הנעדר אותר'],
      ['ended_stopped', 'המסע הופסק'],
    ] as const) {
      const [one] = missedMissionNotifications(baseline, mission({ status }), now);
      expect(one).toMatchObject({ kind: 'mission', title, occurredAt: now });
    }
  });

  it('tells about a resume', () => {
    const [one] = missedMissionNotifications(missionBaseline(mission({ status: 'paused' })), mission(), now);
    expect(one?.title).toBe('המסע חודש');
  });

  it('tells about a new LKP, and about an LKP that appeared or went away', () => {
    const moved = mission({ lkp: { ...lkp, observedAt: '2026-12-04T09:00:00.000Z' } });
    expect(missedMissionNotifications(missionBaseline(mission()), moved, now)).toMatchObject([
      { kind: 'lkp', title: 'ה-LKP עודכן', href: '/map' },
    ]);
    expect(missedMissionNotifications(missionBaseline(mission({ lkp: null })), mission(), now)).toHaveLength(1);
    expect(missedMissionNotifications(missionBaseline(mission()), mission({ lkp: null }), now)).toEqual([]);
  });

  it('tells about both a pause and a new LKP, each once, with ids that differ', () => {
    const changed = mission({ status: 'paused', lkp: { ...lkp, observedAt: '2026-12-04T09:00:00.000Z' } });
    const all = missedMissionNotifications(missionBaseline(mission()), changed, now);
    expect(all.map((n) => n.kind).sort()).toEqual(['lkp', 'mission']);
    expect(new Set(all.map((n) => n.id)).size).toBe(2);
  });
});

describe('the same LKP read two ways', () => {
  it('is not news: the key order and the extra fields do not matter', () => {
    const baseline = missionBaseline(mission());
    const reordered = {
      observedAt: lkp.observedAt,
      position: { coordinates: lkp.position.coordinates, type: 'Point' as const },
    };
    expect(missedMissionNotifications(baseline, mission({ lkp: reordered }), now)).toEqual([]);
  });
});

describe('baselineAfterEvent', () => {
  const missionId = '00000000-0000-4000-8000-000000000001';
  it('takes the mission of an update, and the LKP of a change when the phone knew the mission', () => {
    expect(
      baselineAfterEvent({ type: 'mission.updated', missionId, mission: mission({ status: 'paused' }) }, null),
    ).toMatchObject({
      status: 'paused',
    });
    const current = missionBaseline(mission());
    const moved = { ...lkp, observedAt: '2026-12-04T09:00:00.000Z' };
    expect(baselineAfterEvent({ type: 'lkp.changed', missionId, lkp: moved }, current)?.lkp).toContain('09:00:00');
    expect(baselineAfterEvent({ type: 'lkp.changed', missionId, lkp: moved }, null)).toBeNull();
  });
});
