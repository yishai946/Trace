import type { MissionPolygon, MoveOrder, Participant, Sos } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { moveBlock, moveLines, moveOptions, moveStatusText, STAY, TO_RALLY } from '.';

const polygons = [
  { id: 'a', name: 'א', status: 'active' },
  { id: 'b', name: 'ב', status: 'unassigned' },
  { id: 'c', name: 'ג', status: 'completed' },
] as MissionPolygon[];
const order = (change: Partial<MoveOrder>) =>
  ({ toPolygonId: 'b', status: 'pending', failure: null, deliveredAt: null, readAt: null, ...change }) as MoveOrder;

describe('moveView', () => {
  it('offers the other areas that are not Completed, and the rally point', () => {
    expect(moveOptions(polygons, 'a').map((o) => o.id)).toEqual(['b', TO_RALLY]);
  });

  it('sends a line only for a searcher who has somewhere to go', () => {
    expect(moveLines({ p1: 'b', p2: STAY, p3: TO_RALLY })).toEqual([
      { participantId: 'p1', polygonId: 'b' },
      { participantId: 'p3', polygonId: null },
    ]);
  });

  it('blocks a searcher with an active SOS or offline', () => {
    const searcher = { id: 'p1', offline: false } as Participant;
    const sos = [{ sender: { participantId: 'p1' }, status: 'active' }] as Sos[];
    expect(moveBlock(searcher, sos)).toBe('SOS פעיל');
    expect(moveBlock({ ...searcher, offline: true }, [])).toBe('לא מקוון');
    expect(moveBlock(searcher, [])).toBeNull();
  });

  it('says where to and how far the message got, or why the move failed', () => {
    expect(moveStatusText(order({ deliveredAt: '2026-10-03T13:00:00Z' }), polygons)).toBe(
      'ממתין לאישור לאזור ב (קיבל, טרם אישר)',
    );
    expect(moveStatusText(order({ toPolygonId: null, status: 'failed', failure: 'SOS_ACTIVE' }), polygons)).toContain(
      'לנקודת הכינוס לא בוצעה: יש SOS פעיל',
    );
  });
});
