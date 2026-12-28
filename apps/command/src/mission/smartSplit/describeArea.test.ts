import { describe, expect, it } from 'vitest';
import { compassName, distanceName, durationName } from './describeArea';

describe('describeArea', () => {
  it('names the compass point of a bearing', () => {
    expect(compassName(0)).toBe('צפון');
    expect(compassName(359)).toBe('צפון');
    expect(compassName(92)).toBe('מזרח');
    expect(compassName(225)).toBe('דרום־מערב');
  });

  it('writes a distance in meters or kilometers', () => {
    expect(distanceName(480)).toBe('480 מ׳');
    expect(distanceName(1240)).toBe('1.2 ק״מ');
  });

  it('writes a duration in hours and minutes', () => {
    expect(durationName(45)).toBe('45 דק׳');
    expect(durationName(120)).toBe('2 ש׳');
    expect(durationName(150)).toBe('2 ש׳ 30 דק׳');
  });
});
