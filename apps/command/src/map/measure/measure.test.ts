import { describe, expect, it } from 'vitest';
import { formatLength, measureLine } from '.';

describe('formatLength', () => {
  it('shows whole meters under a kilometer', () => {
    expect(formatLength(0)).toBe('0 מ׳');
    expect(formatLength(124.6)).toBe('125 מ׳');
  });

  it('shows kilometers with two decimals from a kilometer up', () => {
    expect(formatLength(1000)).toBe('1.00 ק״מ');
    expect(formatLength(12345)).toBe('12.35 ק״מ');
  });
});

describe('measureLine', () => {
  it('is 0 for no point or a single point', () => {
    expect(measureLine([])).toEqual({ total: 0, last: 0 });
    expect(measureLine([[35, 31]])).toEqual({ total: 0, last: 0 });
  });

  it('gives the whole route and its last leg', () => {
    const { total, last } = measureLine([
      [35, 31],
      [35, 31.01],
      [35.01, 31.01],
    ]);
    expect(last).toBeGreaterThan(900);
    expect(last).toBeLessThan(1000);
    expect(total).toBeGreaterThan(last);
    expect(total).toBeGreaterThan(2000);
  });
});
