import { describe, expect, it } from 'vitest';
import { clopperPearson } from './evaluate.stats';

describe('clopperPearson', () => {
  it('matches the known exact interval for 3 of 7', () => {
    const { low, high } = clopperPearson(3, 7);
    expect(low).toBeCloseTo(0.099, 3);
    expect(high).toBeCloseTo(0.8159, 3);
  });

  it('is open at the top for all hits and at the bottom for none', () => {
    expect(clopperPearson(0, 5).low).toBe(0);
    expect(clopperPearson(0, 5).high).toBeCloseTo(0.5218, 3);
    expect(clopperPearson(5, 5).high).toBe(1);
    expect(clopperPearson(5, 5).low).toBeCloseTo(0.4782, 3);
  });

  it('knows nothing with no cases', () => {
    expect(clopperPearson(0, 0)).toEqual({ low: 0, high: 1 });
  });
});
