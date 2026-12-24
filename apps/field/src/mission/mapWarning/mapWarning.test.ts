import { describe, expect, it } from 'vitest';
import { mapWarning, OFF_ROUTE } from '.';

describe('mapWarning', () => {
  it('has none when nothing is wrong', () => {
    expect(mapWarning({ gpsLost: false, locatedWaiting: false })).toBeNull();
  });

  it('says the mission ended, not that the battery is low, once the commander ended it', () => {
    const base = { gpsLost: false, locatedWaiting: false, batteryLevel: 1 };
    expect(mapWarning({ ...base, missionLocated: true })?.text).toContain('הנעדר אותר');
    expect(mapWarning({ ...base, missionStopped: 'מזג אוויר' })?.text).toContain('החיפוש הופסק');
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

  it('says the mission ended because the missing person was located, after leaving the polygon (UC-C16)', () => {
    const base = { gpsLost: true, locatedWaiting: true, notUpToDate: true };
    expect(mapWarning({ ...base, missionLocated: true })?.text).toBe(
      'הנעדר אותר והמסע הסתיים. יש להפסיק את החיפוש ולחזור מהשטח. בסיום אפשר ללחוץ על "סיימתי פעילות" למטה.',
    );
    expect(mapWarning({ ...base, missionLocated: true, outsidePolygon: true })?.text).toContain('יצאתם מגבול');
    expect(mapWarning({ gpsLost: false, locatedWaiting: false, missionLocated: false })).toBeNull();
  });

  it('tells the searchers to return to the Rally Point while the commander paused the mission (UC-C15)', () => {
    const base = { gpsLost: true, locatedWaiting: true, notUpToDate: true };
    expect(mapWarning({ ...base, missionPaused: true })?.text).toBe('החיפוש הושהה, יש לחזור לנקודת הכינוס.');
    expect(mapWarning({ ...base, missionPaused: true, outsidePolygon: true })?.text).toContain('יצאתם מגבול');
    expect(mapWarning({ ...base, missionPaused: true, missionLocated: true })?.text).toContain('הנעדר אותר');
    expect(mapWarning({ gpsLost: false, locatedWaiting: false, missionPaused: false })).toBeNull();
  });

  it('says the mission was stopped with the reason, after located and before paused (UC-C17)', () => {
    const base = { gpsLost: true, locatedWaiting: true, notUpToDate: true };
    const stopped = { ...base, missionStopped: 'מזג אוויר' };
    expect(mapWarning(stopped)?.text).toBe(
      'החיפוש הופסק: \u2068מזג אוויר\u2069. יש להפסיק את החיפוש ולחזור מהשטח. בסיום אפשר ללחוץ על "סיימתי פעילות" למטה.',
    );
    expect(mapWarning({ ...stopped, outsidePolygon: true })?.text).toContain('יצאתם מגבול');
    expect(mapWarning({ ...stopped, missionLocated: true })?.text).toContain('הנעדר אותר');
    expect(mapWarning({ ...stopped, missionPaused: true })?.text).toContain('החיפוש הופסק');
    expect(mapWarning({ gpsLost: false, locatedWaiting: false, missionStopped: null })).toBeNull();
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
