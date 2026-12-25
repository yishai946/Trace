import type { TimelineEvent } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { endedExitIds } from '.';

const searcher = '00000000-0000-4000-8000-00000000000a';
const polygonId = '00000000-0000-4000-8000-0000000000b1';
const other = '00000000-0000-4000-8000-0000000000b2';
const base = {
  id: '00000000-0000-4000-8000-00000000f001',
  missionId: '00000000-0000-4000-8000-000000000001',
  occurredAt: '2026-10-03T13:10:00.000Z',
  actor: { kind: 'system' },
  subject: { kind: 'participant', id: searcher, label: 'דנה כהן', callsign: 4 },
} as const;
const exit: TimelineEvent = {
  ...base,
  type: 'searcher.left_polygon',
  details: { polygonId, polygonName: 'ואדי', meters: 80 },
};
const later = { ...base, id: '00000000-0000-4000-8000-00000000f002' };
const polygon = (id: string) => ({ kind: 'polygon', id, label: 'ואדי', callsign: null }) as const;
const finished = (participantId: string): TimelineEvent => ({
  ...later,
  type: 'search.finished',
  actor: { kind: 'searcher', participantId, callsign: 4, name: 'דנה כהן' },
  subject: polygon(polygonId),
  details: {},
});
const ids = [`warning:${exit.id}`];

describe('endedExitIds', () => {
  it('keeps the exit of a searcher nothing has happened to since', () => {
    expect(endedExitIds([exit])).toEqual([]);
  });

  it('ends an exit when the searcher returns, is reassigned or ends their activity', () => {
    const returned: TimelineEvent = {
      ...later,
      type: 'searcher.returned_to_polygon',
      details: { polygonId, polygonName: 'ואדי' },
    };
    expect(endedExitIds([exit, returned])).toEqual(ids);
    expect(endedExitIds([exit, { ...later, type: 'participant.ended', details: {} }])).toEqual(ids);
    expect(endedExitIds([returned, exit])).toEqual([]);
  });

  it('ends an exit when that searcher finishes searching, not when another one does', () => {
    expect(endedExitIds([exit, finished(searcher)])).toEqual(ids);
    expect(endedExitIds([exit, finished(other)])).toEqual([]);
  });

  it('ends an exit when its polygon is completed or the mission is paused', () => {
    const completed = (id: string): TimelineEvent => ({
      ...later,
      type: 'polygon.completed',
      subject: polygon(id),
      details: { endedTasks: 1 },
    });
    expect(endedExitIds([exit, completed(polygonId)])).toEqual(ids);
    expect(endedExitIds([exit, completed(other)])).toEqual([]);
    expect(endedExitIds([exit, { ...later, type: 'mission.paused', details: {} }])).toEqual(ids);
  });
});
