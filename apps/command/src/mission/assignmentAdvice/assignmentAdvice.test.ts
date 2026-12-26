import type { Participant, PolygonTerrain } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { participants, polygonA, polygonB } from '../fixtures';
import type { PolygonPriority } from '../polygonPriority';
import { assignmentAdvice, fitProfileOf } from '.';

const [dana, michal] = participants as [Participant, Participant];
const profile = (patch: Partial<NonNullable<Participant['fieldProfile']>>): Participant['fieldProfile'] => ({
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: '2026-12-25T10:00:00.000Z',
  ...patch,
});
const waiting = (id: string, callsign: number, fieldProfile: Participant['fieldProfile']): Participant => ({
  ...michal,
  id,
  callsign,
  status: 'available',
  polygonId: null,
  fieldProfile,
});
const steep: PolygonTerrain = {
  polygonId: polygonA.id,
  slope: { meanDeg: 24, maxDeg: 38 },
  landCover: 'tree',
};
const gentle: PolygonTerrain = { polygonId: polygonB.id, slope: { meanDeg: 3, maxDeg: 8 }, landCover: 'grass' };
const priority = (current: number): PolygonPriority => ({ initial: current, current, density: current });
const polygons = [polygonA, polygonB];

describe('assignmentAdvice', () => {
  it('has no profile for a searcher who filled in nothing', () => {
    expect(fitProfileOf(waiting('x', 20, null))).toBeNull();
    expect(fitProfileOf(waiting('x', 20, profile({ updatedAt: null })))).toBeNull();
    expect(fitProfileOf(waiting('x', 20, profile({ fitness: 'high' })))).toEqual({
      fitness: 'high',
      experience: null,
      skills: [],
    });
  });

  it('ranks the areas by fit, with the reason, and keeps the order without a profile', () => {
    const advice = assignmentAdvice({
      polygons,
      participants: [],
      terrain: [steep, gentle],
      priorities: new Map(),
    });
    const fit = waiting('f', 21, profile({ fitness: 'low' }));
    const ranked = advice.rankAreas(fit, polygons);
    expect(ranked.map((row) => row.area.id)).toEqual([polygonB.id, polygonA.id]);
    expect(ranked[0]?.fit?.reasons).toEqual(['שטח מתון, מתאים לכושר נמוך']);
    expect(ranked[1]?.fit?.level).toBe('poor');
    const none = advice.rankAreas(waiting('n', 22, null), polygons);
    expect(none.map((row) => row.area.id)).toEqual([polygonA.id, polygonB.id]);
    expect(none.every((row) => row.fit === null)).toBe(true);
  });

  it('uses the probability map to give the highest POA to experienced searchers', () => {
    const advice = assignmentAdvice({
      polygons,
      participants: [],
      terrain: [],
      priorities: new Map([
        [polygonA.id, priority(0.3)],
        [polygonB.id, priority(0.01)],
      ]),
    });
    const unit = waiting('u', 23, profile({ experience: 'rescue_unit' }));
    expect(advice.fitOf(unit, polygonA.id)?.reasons).toEqual(['POA גבוה, חבר ביחידת חילוץ']);
    expect(advice.fitOf(unit, polygonB.id)?.score).toBe(0);
    expect(advice.missingOf(polygonA.id)).toEqual(['terrain']);
  });

  it('works from the skills alone, and says what is missing', () => {
    const advice = assignmentAdvice({ polygons, participants: [], terrain: undefined, priorities: new Map() });
    const medic = waiting('m', 24, profile({ skills: ['first_aid'] }));
    expect(advice.fitOf(medic, polygonA.id)).toMatchObject({
      reasons: ['אין עדיין עזרה ראשונה באזור'],
      missing: ['terrain', 'probability'],
    });
    expect(advice.missingOf(polygonA.id)).toEqual(['terrain', 'probability']);
  });

  it('spreads first aid, without counting the searcher who is being moved', () => {
    const medic: Participant = {
      ...dana,
      polygonId: polygonA.id,
      status: 'assigned',
      fieldProfile: profile({ skills: ['first_aid'] }),
    };
    const advice = assignmentAdvice({ polygons, participants: [medic], terrain: [], priorities: new Map() });
    expect(advice.fitOf(medic, polygonA.id)?.reasons).toEqual(['אין עדיין עזרה ראשונה באזור']);
    const another = waiting('m2', 25, profile({ skills: ['first_aid'] }));
    expect(advice.fitOf(another, polygonA.id)?.reasons).toEqual(['כבר יש באזור עזרה ראשונה']);
    expect(advice.fitOf(another, polygonB.id)?.reasons).toEqual(['אין עדיין עזרה ראשונה באזור']);
  });

  it('has no fit for an area that is not on the map', () => {
    const advice = assignmentAdvice({ polygons, participants: [], terrain: [], priorities: new Map() });
    expect(advice.fitOf(waiting('z', 26, profile({ fitness: 'high' })), 'gone')).toBeNull();
  });

  it('lists the waiting searchers who suit an area, best first, and leaves out the rest', () => {
    const strong = waiting('s1', 30, profile({ fitness: 'high', skills: ['climbing'] }));
    const fit = waiting('s2', 31, profile({ fitness: 'high' }));
    const weak = waiting('s3', 32, profile({ fitness: 'low' }));
    const noProfile = waiting('s4', 33, null);
    const busy: Participant = { ...strong, id: 's5', callsign: 34, status: 'assigned', polygonId: polygonB.id };
    const advice = assignmentAdvice({
      polygons,
      participants: [weak, noProfile, fit, strong, busy],
      terrain: [steep, gentle],
      priorities: new Map(),
    });
    expect(advice.suitedSearchers(polygonA.id).map((row) => row.searcher.id)).toEqual(['s1', 's2']);
    expect(advice.suitedSearchers(polygonA.id, 1)).toHaveLength(1);
    expect(advice.suitedSearchers(polygonB.id).map((row) => row.searcher.id)).toEqual(['s3']);
  });
});
