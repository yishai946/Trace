import { describe, expect, it } from 'vitest';
import { participants, reportFinding, sosActive } from '../fixtures';
import { withSignsOfLife } from '.';

const dana = { ...participants[0]!, lastUpdateAt: '2026-10-03T13:40:00.000Z' };
// reportFinding (04) arrived 13:44:05 and sosActive (04) 13:58:10, both after the last update.

describe('withSignsOfLife', () => {
  it('counts a newer report or SOS of the searcher as their last update', () => {
    expect(withSignsOfLife([dana], [reportFinding], [])[0]?.lastUpdateAt).toBe(reportFinding.createdAt);
    expect(withSignsOfLife([dana], [reportFinding], [sosActive])[0]?.lastUpdateAt).toBe(sosActive.activatedAt);
  });

  it('keeps a later update, and ignores what other searchers sent', () => {
    const later = { ...dana, lastUpdateAt: '2026-10-03T14:30:00.000Z' };
    expect(withSignsOfLife([later], [reportFinding], [sosActive])).toEqual([later]);
    const other = { ...dana, callsign: 7, id: 'x' };
    expect(withSignsOfLife([other], [reportFinding], [sosActive])).toEqual([other]);
  });

  it('leaves the list as it is when nothing changes', () => {
    const list = [dana];
    expect(withSignsOfLife(list, [], [])).toBe(list);
  });
});
