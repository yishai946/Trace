import { describe, expect, it } from 'vitest';
import { areaName, areaNameCandidates, nextAreaNumber, shortAreaName } from '.';

describe('nextAreaNumber', () => {
  it('starts at 1', () => {
    expect(nextAreaNumber([])).toBe(1);
  });

  it('goes past the numbers of old and new automatic names', () => {
    expect(nextAreaNumber(['פוליגון 4', 'ואדי'])).toBe(5);
    expect(nextAreaNumber(['7 · צפון סולם', 'ואדי'])).toBe(8);
  });

  it('does not give a number again after its area was renamed', () => {
    expect(nextAreaNumber(['ואדי', 'חורשה'])).toBe(3);
  });
});

describe('areaName', () => {
  it('joins the number and the place, within the length of a name', () => {
    expect(areaName(7, 'צפון סולם')).toBe('7 · צפון סולם');
    expect(areaName(7)).toBe('פוליגון 7');
    expect(areaName(100, 'א'.repeat(80)).length).toBeLessThanOrEqual(60);
  });

  it('shortens to the number only where the name is automatic', () => {
    expect(shortAreaName('7 · צפון סולם')).toBe('7');
    expect(shortAreaName('ואדי צפוני')).toBe('ואדי צפוני');
  });
});

describe('areaNameCandidates', () => {
  const nothing = { places: [], lines: [], acrossMeters: 400, fromLkp: null };

  it('puts a place inside the area first, then a road that crosses it, then places nearby', () => {
    const names = areaNameCandidates({
      ...nothing,
      places: [
        { name: 'ניר יפה', distanceMeters: 1200, bearingDegrees: 270 },
        { name: 'סולם', distanceMeters: 0, bearingDegrees: 0 },
      ],
      lines: [{ name: 'כביש 65', insideMeters: 500 }],
    });
    expect(names).toEqual(['סולם', 'לאורך כביש 65', 'מערבית לניר יפה']);
  });

  it('says which side of a place an area beside it is', () => {
    const places = [{ name: 'סולם', distanceMeters: 300, bearingDegrees: 10 }];
    expect(areaNameCandidates({ ...nothing, places })).toEqual(['צפון סולם']);
  });

  it('falls back to the last known point, and keeps it among many choices', () => {
    const fromLkp = { distanceMeters: 2040, bearingDegrees: 92 };
    expect(areaNameCandidates({ ...nothing, fromLkp })).toEqual(['2 ק״מ מזרחית לנקודה האחרונה']);
    const places = [1, 2, 3, 4, 5, 6].map((i) => ({ name: `מקום ${i}`, distanceMeters: i * 100, bearingDegrees: 0 }));
    const names = areaNameCandidates({ ...nothing, places, fromLkp });
    expect(names).toHaveLength(5);
    expect(names.at(-1)).toBe('2 ק״מ מזרחית לנקודה האחרונה');
  });

  it('uses Hebrew names only, and cuts long ones', () => {
    const lines = [
      { name: 'Wadi Road', insideMeters: 900 },
      { name: 'א'.repeat(80), insideMeters: 800 },
    ];
    const names = areaNameCandidates({ ...nothing, lines });
    expect(names).toHaveLength(1);
    expect(names[0]?.length).toBeLessThanOrEqual(52);
  });

  it('has no name for an area with nothing around and no last known point', () => {
    expect(areaNameCandidates(nothing)).toEqual([]);
  });
});
