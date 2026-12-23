import { describe, expect, it } from 'vitest';
import { LAND_COVER_CODES, landCoverOfCode } from './landCover';

describe('landCoverOfCode', () => {
  it('names every WorldCover class', () => {
    for (const [name, code] of Object.entries(LAND_COVER_CODES)) expect(landCoverOfCode(code)).toBe(name);
  });

  it('has no class for no data or an unknown value', () => {
    expect(landCoverOfCode(0)).toBeNull();
    expect(landCoverOfCode(55)).toBeNull();
  });
});
