import { describe, expect, it } from 'vitest';
import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { profileSummary } from './profileSummary';

describe('profileSummary', () => {
  it('names what is set, in form order', () => {
    expect(
      profileSummary({
        ...EMPTY_MISSION_PROFILE,
        lpbCategory: 'hiker',
        terrainType: 'dry-mountain',
        mobility: 'limited',
        destination: 'המעיין',
        travelDirection: 'ne',
      }),
    ).toBe('מטייל · אקלים יבש, הררי · ניידות מוגבלת · יעד: המעיין · כיוון: צפון־מזרח');
  });

  it('says there is no category when none is set', () => {
    expect(profileSummary(EMPTY_MISSION_PROFILE)).toBe('הקטגוריה לא ידועה');
    expect(profileSummary({ ...EMPTY_MISSION_PROFILE, experience: 'some' })).toBe('הקטגוריה לא ידועה · ניסיון בסיסי');
  });
});
