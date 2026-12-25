import { describe, expect, it } from 'vitest';
import { canReportFinding } from './SheetActions';

describe('canReportFinding', () => {
  it.each([
    ['searching', false, true],
    ['paused', false, true],
    ['searching', true, true],
    ['ready', true, true],
    ['ready', false, false],
    ['finished', false, false],
    ['finished', true, false],
    [null, false, false],
  ] as const)('task %s, mission paused %s: %s', (taskStatus, missionPaused, expected) => {
    expect(canReportFinding(taskStatus, missionPaused)).toBe(expected);
  });
});
