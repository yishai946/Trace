import { describe, expect, it } from 'vitest';
import { pushFix, smoothedPosition } from './smoothing';

const fix = (lng: number, at: number, accuracy: number | null = 5) => ({
  position: [lng, 31.7] as [number, number],
  accuracy,
  at,
});

describe('smoothing the guidance position (#1032)', () => {
  it('keeps the newest three fixes of the last twenty seconds', () => {
    let recent = [fix(35.1, 0)];
    for (const at of [5_000, 10_000, 15_000]) recent = pushFix(recent, fix(35.1, at));
    expect(recent.map((f) => f.at)).toEqual([5_000, 10_000, 15_000]);
    expect(pushFix(recent, fix(35.1, 60_000)).map((f) => f.at)).toEqual([60_000]);
  });

  it('averages the positions so one jump moves the guidance by a third, and trusts the precise fix more', () => {
    const jumpy = smoothedPosition([fix(35.1, 0), fix(35.1, 5_000), fix(35.1003, 10_000)]);
    expect(jumpy?.[0]).toBeCloseTo(35.1001, 4);
    const weighted = smoothedPosition([fix(35.1, 0, 3), fix(35.2, 5_000, 30)]);
    expect(weighted?.[0]).toBeLessThan(35.101);
  });

  it('gives nothing without fixes', () => {
    expect(smoothedPosition([])).toBeNull();
  });
});
