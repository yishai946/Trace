import { describe, expect, it } from 'vitest';
import { BANDS } from './bands';
import { PERIOD_MS, waveOpacity } from './wave';

describe('waveOpacity', () => {
  it('lights the near rings before the far ones', () => {
    expect(waveOpacity(0, PERIOD_MS * 0.2)).toBeGreaterThan(waveOpacity(BANDS - 1, PERIOD_MS * 0.2));
    expect(waveOpacity(BANDS - 1, PERIOD_MS * 0.8)).toBeGreaterThan(waveOpacity(0, PERIOD_MS * 0.8));
  });
});
