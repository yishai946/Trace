import { describe, expect, it } from 'vitest';
import { headingTo } from './safeTriangle';

// A submenu on the left of the navigation (RTL): its right edge faces the rows.
const panel = { left: 0, right: 200, top: 100, bottom: 200 };
const apex = { x: 300, y: 110 };

describe('headingTo', () => {
  it('accepts a diagonal path from the row to the far corner of the submenu', () => {
    expect(headingTo({ x: 250, y: 150 }, apex, panel)).toBe(true);
    expect(headingTo({ x: 210, y: 190 }, apex, panel)).toBe(true);
  });

  it('rejects moving straight down to another row, or away from the submenu', () => {
    expect(headingTo({ x: 300, y: 150 }, apex, panel)).toBe(false);
    expect(headingTo({ x: 320, y: 112 }, apex, panel)).toBe(false);
    expect(headingTo({ x: 250, y: 260 }, apex, panel)).toBe(false);
  });

  it('faces the left edge when the submenu opened on the right', () => {
    const flipped = { left: 400, right: 600, top: 100, bottom: 200 };
    expect(headingTo({ x: 350, y: 150 }, apex, flipped)).toBe(true);
    expect(headingTo({ x: 250, y: 150 }, apex, flipped)).toBe(false);
  });
});
