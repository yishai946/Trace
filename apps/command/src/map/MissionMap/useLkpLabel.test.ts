import { describe, expect, it } from 'vitest';
import { labelSide } from './useLkpLabel';

describe('labelSide', () => {
  it('reads to the left of the symbol, as before', () => {
    expect(labelSide(300, 100, 375)).toBe('left');
  });

  it('moves to the right of the symbol when the left side would run off the screen', () => {
    expect(labelSide(70, 100, 375)).toBe('right');
  });

  it('keeps the left side when neither side fits', () => {
    expect(labelSide(100, 200, 300)).toBe('left');
  });
});
