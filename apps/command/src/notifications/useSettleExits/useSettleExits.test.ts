import type { Participant, TimelineEvent } from '@trace/schemas';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSettleExits } from '.';
import { participants, polygonA } from '../../mission/fixtures';

const found = participants[0];
if (!found) throw new Error('fixture');
const dana: Participant = found;
const base = {
  missionId: '00000000-0000-4000-8000-000000000001',
  actor: { kind: 'system' },
  subject: { kind: 'participant', id: dana.id, label: 'דנה כהן', callsign: 4 },
} as const;
const details = { polygonId: polygonA.id, polygonName: polygonA.name };
const exit: TimelineEvent = {
  ...base,
  id: '00000000-0000-4000-8000-00000000f001',
  occurredAt: '2026-10-03T13:10:00.000Z',
  type: 'searcher.left_polygon',
  details: { ...details, meters: 80 },
};
const back: TimelineEvent = {
  ...base,
  id: '00000000-0000-4000-8000-00000000f002',
  occurredAt: '2026-10-03T13:12:00.000Z',
  type: 'searcher.returned_to_polygon',
  details,
};

function setup(events: TimelineEvent[], searcher: Participant, isFetching = false) {
  const settleAll = vi.fn();
  renderHook(() =>
    useSettleExits(
      { timeline: { data: events, isFetching }, participants: { data: [searcher], isFetching: false } },
      settleAll,
    ),
  );
  return settleAll;
}

describe('useSettleExits', () => {
  it('leaves the notification of a searcher who is still outside', () => {
    expect(setup([exit], dana)).not.toHaveBeenCalled();
  });

  it('settles the exit once the searcher is back', () => {
    expect(setup([exit, back], dana)).toHaveBeenCalledWith([`warning:${exit.id}`]);
  });

  it('settles the exit of a searcher who is no longer Searching there', () => {
    expect(setup([exit], { ...dana, taskStatus: 'paused' })).toHaveBeenCalledWith([`warning:${exit.id}`]);
    expect(setup([exit], { ...dana, status: 'ended' })).toHaveBeenCalledWith([`warning:${exit.id}`]);
  });

  it('waits while a list is being fetched again, since the other one may be newer', () => {
    expect(setup([exit], { ...dana, taskStatus: 'paused' }, true)).not.toHaveBeenCalled();
  });
});
