import type { OwnParticipation } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { sheetPhase, sheetText } from '.';

const participation: OwnParticipation = {
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 4,
  status: 'assigned',
  polygonId: '00000000-0000-4000-8000-0000000000a1',
  taskStatus: 'ready',
};

describe('sheetPhase', () => {
  it.each([
    ['ready', false, 'ready'],
    [null, false, 'ready'],
    ['searching', false, 'searching'],
    ['paused', false, 'paused'],
    ['finished', false, 'finished'],
    ['searching', true, 'missionPaused'],
    ['ready', true, 'missionPaused'],
    ['finished', true, 'finishedPaused'],
  ] as const)('reads task %s, mission paused %s, as %s', (task, paused, phase) => {
    expect(sheetPhase(task, paused, null)).toBe(phase);
  });

  it('puts the end of the mission before everything', () => {
    expect(sheetPhase('finished', true, { kind: 'located' })).toBe('missionEnded');
  });
});

describe('sheetText', () => {
  const text = (canStart: boolean) => sheetText({ phase: 'ready', end: null, participation, polygons: [], canStart });

  it('says ready only when nothing blocks the start', () => {
    expect(text(true).title).toBe('מוכן להתחיל');
    expect(text(false).title).toBe('שובצת לפוליגון');
  });

  it('names no polygon it does not know', () => {
    expect(text(true).detail).toBe('הפוליגון שלך נטען…');
  });
});
