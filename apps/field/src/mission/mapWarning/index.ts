import { LOW_BATTERY_PERCENT } from '@trace/domain';

/** The level the searcher is warned about (decision 45). */
export const isLowBattery = (level: number | null | undefined) =>
  typeof level === 'number' && level < LOW_BATTERY_PERCENT;

/** Said wherever information saved on the phone shows because the server cannot be reached (UC-F04). */
export const NOT_UP_TO_DATE = 'מוצג מידע שנשמר במכשיר. ייתכן שהוא לא מעודכן.';

/** Said while a "הנעדר אותר" report waits on the phone (UC-F09). */
export const LOCATED_WAITING = '"הנעדר אותר" עוד לא הגיע למנהל';

export type MapWarning = 'outside' | 'locatedWaiting' | 'gpsLost' | 'lowBattery';

/**
 * What the searcher is warned of over the map, the gravest first; only the first shows (#1145). Leaving the polygon is
 * a safety matter that stays while it lasts (UC-S04); then a "הנעדר אותר" report that waits on the phone, since the
 * commander has not heard the person was found (UC-F09); then a lost GPS (decision 42) and a low battery (decision 45).
 * No connection is said by the status line above the map, and a paused or ended mission by the sheet under it.
 */
export function mapWarnings(input: {
  outsidePolygon: boolean;
  /** A "הנעדר אותר" report is waiting to be sent. */
  locatedWaiting: boolean;
  gpsLost: boolean;
  /** The phone's battery in percent while tracking; null otherwise. */
  batteryLevel: number | null;
}): MapWarning[] {
  const active: [MapWarning, boolean][] = [
    ['outside', input.outsidePolygon],
    ['locatedWaiting', input.locatedWaiting],
    ['gpsLost', input.gpsLost],
    ['lowBattery', isLowBattery(input.batteryLevel)],
  ];
  return active.filter(([, on]) => on).map(([warning]) => warning);
}
