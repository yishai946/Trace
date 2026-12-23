import { describe, expect, it } from 'vitest';
import { formatSquareKm } from './squareKm';

describe('formatSquareKm', () => {
  it('writes an area in square kilometers, with more digits for a small one', () => {
    expect(formatSquareKm(2_345_000)).toBe('2.3 קמ״ר');
    expect(formatSquareKm(420_000)).toBe('0.42 קמ״ר');
    expect(formatSquareKm(8_000)).toBe('0.008 קמ״ר');
    expect(formatSquareKm(0)).toBe('0 קמ״ר');
  });
});
