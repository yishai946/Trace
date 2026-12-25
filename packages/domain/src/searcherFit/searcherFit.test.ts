import { describe, expect, it } from 'vitest';
import { missingDataText, poaTierOf, searcherFit, type AreaTraits, type FitProfile } from '.';

const noProfile: FitProfile = { fitness: null, experience: null, skills: [] };
const steep: AreaTraits = { slope: { meanDeg: 22, maxDeg: 35 }, landCover: 'tree', poa: 'normal', firstAiders: 0 };
const flat: AreaTraits = { slope: { meanDeg: 3, maxDeg: 9 }, landCover: 'grass', poa: 'normal', firstAiders: 0 };

describe('searcherFit', () => {
  it('has no score for a searcher without a profile', () => {
    expect(searcherFit(null, steep)).toBeNull();
  });

  it('matches high fitness to steep ground and names why', () => {
    const fit = searcherFit({ ...noProfile, fitness: 'high' }, steep);
    expect(fit).toMatchObject({ level: 'good', score: 2, reasons: ['שטח תלול, כושר גבוה'], missing: [] });
  });

  it('warns about low fitness on steep ground and prefers gentle ground for it', () => {
    const low = { ...noProfile, fitness: 'low' } as const;
    expect(searcherFit(low, steep)).toMatchObject({ level: 'poor', reasons: ['שטח תלול, כושר נמוך'] });
    expect(searcherFit(low, flat)).toMatchObject({ score: 1, reasons: ['שטח מתון, מתאים לכושר נמוך'] });
  });

  it('counts a steep spot as steep even when the mean is moderate', () => {
    const area = { ...steep, slope: { meanDeg: 10, maxDeg: 32 } };
    expect(searcherFit({ ...noProfile, fitness: 'high' }, area)?.score).toBe(2);
  });

  it('is neutral on moderate ground', () => {
    const area = { ...steep, slope: { meanDeg: 11, maxDeg: 22 }, landCover: null };
    expect(searcherFit({ ...noProfile, fitness: 'high' }, area)).toMatchObject({ level: 'neutral', reasons: [] });
  });

  it('gives climbing to steep ground, and a tracker, dog or rescue unit to a high POA', () => {
    expect(searcherFit({ ...noProfile, skills: ['climbing'] }, steep)?.reasons).toEqual(['שטח תלול, מיומנות טיפוס']);
    const high = { ...flat, poa: 'high' } as const;
    expect(searcherFit({ ...noProfile, skills: ['tracker'] }, high)?.reasons).toEqual(['POA גבוה, גשש']);
    expect(searcherFit({ ...noProfile, skills: ['search_dog'] }, high)?.reasons).toEqual(['POA גבוה, כלב חיפוש']);
    expect(searcherFit({ ...noProfile, experience: 'rescue_unit' }, high)?.reasons).toEqual([
      'POA גבוה, חבר ביחידת חילוץ',
    ]);
    expect(searcherFit({ ...noProfile, experience: 'some' }, high)?.score).toBe(1);
    expect(searcherFit({ ...noProfile, experience: 'rescue_unit' }, flat)?.score).toBe(0);
  });

  it('spreads first aid between areas', () => {
    const medic = { ...noProfile, skills: ['first_aid'] } as const;
    expect(searcherFit(medic, flat)?.reasons).toEqual(['אין עדיין עזרה ראשונה באזור']);
    expect(searcherFit(medic, { ...flat, firstAiders: 1 })?.reasons).toEqual(['כבר יש באזור עזרה ראשונה']);
  });

  it('suits open ground to a drone and forest to navigation', () => {
    expect(searcherFit({ ...noProfile, skills: ['drone'] }, flat)?.reasons).toEqual(['שטח פתוח, רחפן']);
    expect(searcherFit({ ...noProfile, skills: ['navigation'] }, steep)?.reasons).toEqual(['שטח עצים, מיומנות ניווט']);
  });

  it('puts the heaviest reason first and adds the points up', () => {
    const profile = { fitness: 'high', experience: 'some', skills: ['navigation'] } as const;
    const fit = searcherFit(profile, { ...steep, poa: 'high' });
    expect(fit?.score).toBe(4);
    expect(fit?.reasons).toEqual(['שטח תלול, כושר גבוה', 'שטח עצים, מיומנות ניווט', 'POA גבוה, יש ניסיון']);
  });

  it('works from the skills alone when the terrain and the probability are missing', () => {
    const bare: AreaTraits = { slope: null, landCover: null, poa: null, firstAiders: 0 };
    const fit = searcherFit({ fitness: 'high', experience: 'rescue_unit', skills: ['first_aid'] }, bare);
    expect(fit).toMatchObject({
      score: 1,
      reasons: ['אין עדיין עזרה ראשונה באזור'],
      missing: ['terrain', 'probability'],
    });
  });

  it('names only the probability as missing when the terrain is known', () => {
    expect(searcherFit(noProfile, { ...flat, poa: null })?.missing).toEqual(['probability']);
  });
});

describe('poaTierOf', () => {
  it('ranks an area against the highest POA of the mission', () => {
    expect(poaTierOf(0.4, 0.4)).toBe('high');
    expect(poaTierOf(0.2, 0.4)).toBe('high');
    expect(poaTierOf(0.1, 0.4)).toBe('normal');
    expect(poaTierOf(0.01, 0.4)).toBe('low');
  });

  it('has no tier while no area holds any probability', () => {
    expect(poaTierOf(0, 0)).toBeNull();
  });
});

describe('missingDataText', () => {
  it('says what is missing', () => {
    expect(missingDataText([])).toBe('');
    expect(missingDataText(['terrain', 'probability'])).toBe('אין נתוני שטח, אין מפת הסתברות');
  });
});
