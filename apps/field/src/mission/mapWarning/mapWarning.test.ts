import { describe, expect, it } from 'vitest';
import { mapWarning, OFF_ROUTE } from '.';

describe('mapWarning', () => {
  it('has none when nothing is wrong', () => {
    expect(mapWarning({ gpsLost: false, locatedWaiting: false })).toBeNull();
  });

  it('warns of a low battery, after a lost GPS (UC-S04)', () => {
    const base = { locatedWaiting: false, batteryLevel: 19, notUpToDate: true };
    expect(mapWarning({ ...base, gpsLost: false })?.text).toContain('הסוללה נמוכה');
    expect(mapWarning({ ...base, gpsLost: true })?.text).toContain('ה-GPS לא זמין');
    expect(mapWarning({ gpsLost: false, locatedWaiting: false, batteryLevel: 20 })).toBeNull();
  });

  it('warns that the GPS is lost (decision 42)', () => {
    expect(mapWarning({ gpsLost: true, locatedWaiting: false })?.text).toContain('ה-GPS לא זמין');
  });

  it('warns that a "הנעדר אותר" report has not reached the commander', () => {
    expect(mapWarning({ gpsLost: false, locatedWaiting: true })?.text).toBe(
      'דיווח "הנעדר אותר" עדיין לא הגיע למנהל. הוא יישלח אוטומטית כשהחיבור יחזור.',
    );
  });

  it('shows the located report first when both apply: the commander does not know the person was found', () => {
    expect(mapWarning({ gpsLost: true, locatedWaiting: true })?.text).toContain('הנעדר אותר');
  });

  it('warns that saved information shows, after the GPS (UC-F04)', () => {
    expect(mapWarning({ gpsLost: false, locatedWaiting: false, notUpToDate: true })?.text).toContain('נשמר במכשיר');
    expect(mapWarning({ gpsLost: true, locatedWaiting: false, notUpToDate: true })?.text).toContain('ה-GPS לא זמין');
  });

  it('warns that the searcher left the polygon, before every other warning (UC-S04)', () => {
    const warning = mapWarning({ gpsLost: true, locatedWaiting: true, notUpToDate: true, outsidePolygon: true });
    expect(warning?.text).toContain('יצאתם מגבול הפוליגון');
    expect(mapWarning({ gpsLost: false, locatedWaiting: false, outsidePolygon: false })).toBeNull();
  });

  it('says nothing is lost while offline, after the battery and before saved information (UC-F04)', () => {
    const base = { gpsLost: false, locatedWaiting: false, offline: true };
    expect(mapWarning(base)?.text).toBe('אין חיבור. המסלול, הדיווחים והתצפיות נשמרים בטלפון ויישלחו כשהחיבור יחזור.');
    expect(mapWarning({ ...base, batteryLevel: 10 })?.text).toContain('הסוללה נמוכה');
    expect(mapWarning({ ...base, notUpToDate: true })?.text).toContain('אין חיבור');
    expect(mapWarning({ ...base, gpsLost: true })?.text).toContain('ה-GPS לא זמין');
    expect(mapWarning({ ...base, offline: false })).toBeNull();
  });

  it('reminds a searcher who left their scan route, after the battery and before no connection (#606)', () => {
    const base = { gpsLost: false, locatedWaiting: false };
    expect(mapWarning({ ...base, offRoute: true, offline: true })).toMatchObject({
      text: OFF_ROUTE,
      dismissible: true,
    });
    expect(mapWarning({ ...base, offRoute: true, batteryLevel: 5 })?.text).toMatch(/הסוללה נמוכה/);
  });
});
