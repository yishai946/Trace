import { describe, expect, it } from 'vitest';
import { committedPoints, formatLength, measureLine, measureSegments } from '.';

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

describe('committedPoints', () => {
  const line: [number, number][] = [
    [35, 31],
    [35, 31.01],
    [35, 31.02],
  ];

  it('drops the pointer position from a line being drawn', () => {
    expect(committedPoints(line, false)).toEqual(line.slice(0, 2));
    expect(committedPoints(line.slice(0, 1), false)).toEqual([]);
  });

  it('keeps every point of a finished line', () => {
    expect(committedPoints(line, true)).toEqual(line);
  });
});

describe('measureSegments', () => {
  it('has no segment for fewer than two points', () => {
    expect(measureSegments([])).toEqual([]);
    expect(measureSegments([[35, 31]])).toEqual([]);
  });

  it('gives each leg its midpoint and its length', () => {
    const segments = measureSegments([
      [35, 31],
      [35, 31.01],
      [35.01, 31.01],
    ]);
    expect(segments).toHaveLength(2);
    expect(segments[0]?.at[0]).toBeCloseTo(35);
    expect(segments[0]?.at[1]).toBeCloseTo(31.005);
    expect(segments[0]?.meters).toBeGreaterThan(1000);
    expect(segments[1]?.at[0]).toBeCloseTo(35.005);
    expect(segments[1]?.at[1]).toBeCloseTo(31.01);
  });
});
