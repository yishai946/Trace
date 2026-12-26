import { describe, expect, it } from 'vitest';
import { discWithin } from './lens';

describe('discWithin', () => {
  const rho = 10;
  const full = Math.PI * rho * rho;

  it('is 0 outside, the whole disc inside, and the circle itself around a disc that holds the origin', () => {
    expect(discWithin(5, 100, rho)).toBe(0);
    expect(discWithin(200, 100, rho)).toBeCloseTo(full, 9);
    expect(discWithin(4, 3, rho)).toBeCloseTo(Math.PI * 16, 9);
  });

  it('is half of the disc when the edge passes through its middle (to within the curve of the edge)', () => {
    expect(discWithin(1000, 1000, rho) / full).toBeCloseTo(0.5, 2);
  });

  it('grows without jumps as the edge moves out', () => {
    let last = 0;
    for (let r = 0; r <= 130; r += 0.5) {
      const area = discWithin(r, 100, rho);
      expect(area).toBeGreaterThanOrEqual(last - 1e-9);
      expect(area - last).toBeLessThan(2 * rho * 0.5 * 1.2);
      last = area;
    }
    expect(last).toBeCloseTo(full, 9);
  });
});
