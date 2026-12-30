import { describe, expect, it } from 'vitest';
import { isStaleArea } from './index';

describe('isStaleArea', () => {
  it('needs both a lost share of the probability and clearly better free ground', () => {
    expect(isStaleArea({ atCreation: 0.2, now: 0.08, bestFree: 0.2 })).toBe(true);
    expect(isStaleArea({ atCreation: 0.2, now: 0.15, bestFree: 0.4 })).toBe(false);
    expect(isStaleArea({ atCreation: 0.2, now: 0.08, bestFree: 0.1 })).toBe(false);
  });

  it('leaves alone an area that never held much, and one with nowhere better to go', () => {
    expect(isStaleArea({ atCreation: 0.005, now: 0, bestFree: 0.3 })).toBe(false);
    expect(isStaleArea({ atCreation: 0.2, now: 0, bestFree: 0 })).toBe(false);
  });
});
