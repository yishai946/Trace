import { describe, expect, it } from 'vitest';
import { multiPolygonOfPoly } from './poly';

const POLY = `israel
1
   3.4E+01   2.9E+01
   3.6E+01   2.9E+01
   3.6E+01   3.3E+01
   3.4E+01   2.9E+01
END
END
`;

describe('multiPolygonOfPoly', () => {
  it('reads the rings, in scientific notation too', () => {
    expect(multiPolygonOfPoly(POLY)).toBe('MULTIPOLYGON(((34 29,36 29,36 33,34 29)))');
  });

  it('refuses a file that was cut off', () => {
    expect(() => multiPolygonOfPoly(POLY.replace('END\nEND\n', ''))).toThrow('incomplete');
  });
});
