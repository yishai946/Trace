import { describe, expect, it } from 'vitest';
import { mapWarnings } from '.';

const calm = { outsidePolygon: false, locatedWaiting: false, gpsLost: false, batteryLevel: null };

describe('mapWarnings', () => {
  it('has none when nothing is wrong', () => {
    expect(mapWarnings(calm)).toEqual([]);
    expect(mapWarnings({ ...calm, batteryLevel: 20 })).toEqual([]);
  });

  it('warns of a battery under the threshold (decision 45)', () => {
    expect(mapWarnings({ ...calm, batteryLevel: 19 })).toEqual(['lowBattery']);
  });

  it('puts leaving the polygon first, then an unsent "הנעדר אותר", a lost GPS and the battery', () => {
    expect(mapWarnings({ outsidePolygon: true, locatedWaiting: true, gpsLost: true, batteryLevel: 5 })).toEqual([
      'outside',
      'locatedWaiting',
      'gpsLost',
      'lowBattery',
    ]);
  });
});
