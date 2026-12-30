import { describe, expect, it } from 'vitest';
import { WAVE, waveSizeOf } from './areaSplit.wave';

describe('waveSizeOf', () => {
  it('calls for one area for each searcher and half as many again in reserve', () => {
    expect(waveSizeOf({ searchers: 6, freeAreas: 0 }, 0)).toBe(9);
  });

  it('starts from a fixed number when nobody has joined', () => {
    expect(waveSizeOf({ searchers: 0, freeAreas: 0 }, 0)).toBe(WAVE.withoutSearchers);
  });

  it('counts the free areas already saved, and never goes below what was asked for', () => {
    expect(waveSizeOf({ searchers: 6, freeAreas: 4 }, 0)).toBe(5);
    expect(waveSizeOf({ searchers: 2, freeAreas: 10 }, 0)).toBe(0);
    expect(waveSizeOf({ searchers: 2, freeAreas: 10 }, 4)).toBe(4);
  });

  it('proposes at least as many areas as are being replaced', () => {
    expect(waveSizeOf({ searchers: 2, freeAreas: 10, replacing: 3 }, 0)).toBe(3);
    expect(waveSizeOf({ searchers: 6, freeAreas: 0, replacing: 3 }, 0)).toBe(9);
  });
});
