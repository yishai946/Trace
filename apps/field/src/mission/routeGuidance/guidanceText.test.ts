import type { RouteGuidance } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { compassWord, guidanceText, remainingText, wayBackText, roundDistance } from './guidanceText';

const base: RouteGuidance = {
  state: 'on',
  turn: 'straight',
  distanceMeters: 120,
  bearingDegrees: null,
  targetPoint: null,
  remainingMeters: 1900,
  doneShare: 0.38,
};
const said = (change: Partial<RouteGuidance>) => guidanceText({ ...base, ...change });

describe('guidanceText (#1032)', () => {
  it('names the compass in eight ways', () => {
    expect([0, 90, 180, 270, 45, 315, 359].map(compassWord)).toEqual([
      'צפונה',
      'מזרחה',
      'דרומה',
      'מערבה',
      'צפון־מזרחה',
      'צפון־מערבה',
      'צפונה',
    ]);
  });

  it('tells to keep on to the end of the stripe, and which way it turns there', () => {
    expect(said({ turn: 'right' })).toMatchObject({ icon: 'straight', subtitle: 'לסוף הפס, ואז פנו ימינה' });
    expect(said({ turn: 'right' }).title).toContain('המשיכו ישר');
    expect(said({}).subtitle).toBe('לסוף הפס');
  });

  it('announces a near turn with its direction', () => {
    expect(said({ state: 'turn', turn: 'left', distanceMeters: 20 })).toMatchObject({ icon: 'left' });
    expect(said({ state: 'turn', turn: 'back' }).title).toContain('אחורה');
  });

  it('says only a distance and a bearing off the route and at a break, never a path across', () => {
    const off = said({ state: 'off', distanceMeters: 74, bearingDegrees: 90 });
    expect(off).toMatchObject({ icon: 'warning' });
    expect(off.subtitle).toContain('מזרחה');
    expect(off.subtitle).toContain('בדקו שהדרך אליה פנויה');
    const rest = said({ state: 'break', distanceMeters: 150, bearingDegrees: 180 });
    expect(rest.title).toBe('סוף הקטע');
    expect(rest.subtitle).toContain('דרומה');
    expect(rest.subtitle).toContain('עקפו מכשול בעצמכם');
  });

  it('says the route is done', () => {
    expect(said({ state: 'done' })).toMatchObject({ icon: 'done', title: 'סיימתם את המסלול' });
  });

  it('writes what is left in meters or kilometers', () => {
    expect(remainingText(1900)).toContain('1.9');
    expect(remainingText(240)).toContain('240');
  });

  it('says how far and which way the polygon is, or only to go back without a position (UC-S04)', () => {
    expect(wayBackText({ distanceMeters: 25, bearingDegrees: 90 })).toMatch(/25.*מזרחה.*פנה למנהל/);
    expect(wayBackText({ distanceMeters: 3030, bearingDegrees: 90 })).toContain('3.0');
    expect(wayBackText(null)).toBe('חזור לתוך האזור או פנה למנהל.');
  });

  it('rounds distances in steps the position cannot jitter across', () => {
    expect([2, 12, 47, 99, 104, 146].map(roundDistance)).toEqual([5, 10, 45, 100, 100, 150]);
  });

  it('shows no distance left at the end of the route', () => {
    expect(remainingText(0)).toBe('הושלם');
  });
});
