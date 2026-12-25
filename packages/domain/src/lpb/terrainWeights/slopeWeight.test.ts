import { describe, expect, it } from 'vitest';
import { slopeWeight } from './index';

const slope = (meanDeg: number, maxDeg = meanDeg) => ({ meanDeg, maxDeg });

describe('slopeWeight', () => {
  it('is 1 on flat and gentle ground, and where there is no slope data', () => {
    expect(slopeWeight('hiker', slope(0))).toBe(1);
    expect(slopeWeight('hiker', slope(20))).toBe(1);
    expect(slopeWeight('hiker', null)).toBe(1);
  });

  it('falls straight from the gentle slope to 0 at the barrier slope', () => {
    expect(slopeWeight('hiker', slope(32.5))).toBeCloseTo(0.5, 6);
    expect(slopeWeight('hiker', slope(45))).toBe(0);
    expect(slopeWeight('hiker', slope(70))).toBe(0);
  });

  it('cuts a cell that holds a cliff face', () => {
    expect(slopeWeight('hiker', slope(20, 61))).toBe(0.5);
    expect(slopeWeight('hiker', slope(20, 59))).toBe(1);
  });

  it('never weighs on a climber', () => {
    expect(slopeWeight('climber', slope(80))).toBe(1);
  });
});
