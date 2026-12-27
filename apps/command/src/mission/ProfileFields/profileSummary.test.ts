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

  it('marks a destination that has a location', () => {
    expect(profileSummary({ ...EMPTY_MISSION_PROFILE, destination: 'המעיין', destinationPosition: [35.2, 31.7] })).toBe(
      'הקטגוריה לא ידועה · יעד: המעיין (מסומן)',
    );
  });

  it('says there is no category when none is set', () => {
    expect(profileSummary(EMPTY_MISSION_PROFILE)).toBe('הקטגוריה לא ידועה');
  });
});
