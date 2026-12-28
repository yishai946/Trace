import { describe, expect, it } from 'vitest';
import { coveredAt } from './covered';

describe('coveredAt', () => {
  it('is null with no centers', () => expect(coveredAt([], 6)).toBeNull());

  it('covers a point within the radius, also across a bucket edge and at negative coordinates', () => {
    const at = coveredAt(
      [
        { x: 5.9, y: 0 },
        { x: -0.5, y: -0.5 },
      ],
      6,
    );
    expect(at?.({ x: 6.1, y: 0 })).toBe(true);
    expect(at?.({ x: 11.9, y: 0 })).toBe(true);
    expect(at?.({ x: -5, y: -3 })).toBe(true);
    expect(at?.({ x: 12.5, y: 0 })).toBe(false);
  });
});
