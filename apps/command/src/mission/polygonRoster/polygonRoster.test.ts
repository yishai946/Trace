import { describe, expect, it } from 'vitest';
import { polygonRoster } from '.';
import { participants, polygonA, polygonB } from '../fixtures';

const [dana, michal] = participants;
if (!dana || !michal) throw new Error('fixtures');

describe('polygonRoster', () => {
  it('lists who is assigned and who is searching now, with the display status', () => {
    const paused = { ...michal, status: 'assigned' as const, polygonId: polygonA.id, taskStatus: 'paused' as const };
    const [row] = polygonRoster([polygonA], [dana, paused]);
    expect(row?.status).toBe('active');
    expect(row?.assigned.map((p) => p.callsign)).toEqual([4, 9]);
    expect(row?.searching.map((p) => p.callsign)).toEqual([4]);
  });

  it('counts the open search tasks, which marking the polygon Completed ends', () => {
    const paused = { ...michal, status: 'assigned' as const, polygonId: polygonA.id, taskStatus: 'paused' as const };
    expect(polygonRoster([polygonA], [dana, paused])[0]?.openTasks).toBe(2);
    expect(polygonRoster([polygonA], [{ ...dana, taskStatus: 'finished' }])[0]?.openTasks).toBe(0);
  });

  it('shows an Active polygon nobody is assigned to as unassigned, and keeps Completed', () => {
    const rows = polygonRoster(
      [polygonA, { ...polygonB, status: 'completed' }],
      [{ ...dana, status: 'available', polygonId: null, taskStatus: null }],
    );
    expect(rows.map((r) => [r.polygon.id, r.status])).toEqual([
      [polygonA.id, 'unassigned'],
      [polygonB.id, 'completed'],
    ]);
    expect(rows[0]?.assigned).toEqual([]);
  });

  it('ignores searchers who ended their participation', () => {
    const ended = { ...dana, status: 'ended' as const };
    expect(polygonRoster([polygonA], [ended])[0]?.assigned).toEqual([]);
  });

  it('sorts Active, then unassigned, then Completed, then by name', () => {
    const make = (id: string, name: string, status: 'active' | 'unassigned' | 'completed') => ({
      ...polygonB,
      id,
      name,
      status,
    });
    const rows = polygonRoster(
      [make('d', 'ד', 'completed'), make('c', 'ג', 'unassigned'), make('b', 'ב', 'unassigned'), polygonA],
      participants,
    );
    expect(rows.map((r) => r.polygon.id)).toEqual([polygonA.id, 'b', 'c', 'd']);
  });

  it('carries the coverage', () => {
    expect(polygonRoster([{ ...polygonA, coverage: 40 }], participants)[0]?.coverage).toBe(40);
  });
});
