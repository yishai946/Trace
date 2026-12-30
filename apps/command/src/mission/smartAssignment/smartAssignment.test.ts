import type { Participant } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { participants, polygonA, polygonB } from '../fixtures';
import { planAssignment, type PlanSources } from '.';

const [dana, michal] = participants as [Participant, Participant];
const sources = (patch: Partial<PlanSources> = {}): PlanSources => ({
  selected: new Set([michal.id]),
  participants: [dana, { ...michal, status: 'available', polygonId: null, taskStatus: null }],
  polygons: [polygonA, polygonB],
  terrain: undefined,
  priorities: new Map(),
  activeSos: new Set(),
  pendingMoves: new Map(),
  now: new Date('2026-10-03T12:00:00.000Z'),
  ...patch,
});

describe('planAssignment', () => {
  it('plans only the selected, and counts who is already in an area', () => {
    const plan = planAssignment(sources());
    expect(plan.lines).toMatchObject([{ searcherId: michal.id, areaId: polygonB.id, kind: 'assign' }]);
    expect(plan.missing).toEqual(['terrain', 'probability']);
  });

  it('does not offer a completed area', () => {
    const plan = planAssignment(sources({ polygons: [polygonA, { ...polygonB, status: 'completed' }] }));
    expect(plan.lines[0]?.areaId).toBe(polygonA.id);
  });

  it('counts a pending move at its target and does not move its searcher again', () => {
    const plan = planAssignment(sources({ pendingMoves: new Map([[michal.id, polygonB.id]]) }));
    expect(plan.excluded).toEqual([{ searcherId: michal.id, reason: 'pending' }]);
  });

  it('leaves out a searcher with an open SOS', () => {
    const plan = planAssignment(sources({ activeSos: new Set([michal.id]) }));
    expect(plan.excluded).toEqual([{ searcherId: michal.id, reason: 'sos' }]);
  });
});
