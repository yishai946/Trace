import type { LngLat } from '@trace/geo';
import { MeasureNotice } from './MeasureNotice';
import type { MapTool } from '../MapToolbar';
import styles from './MissionMap.module.css';

interface MapNoticesProps {
  tool: MapTool;
  /** The measuring line's points, while the measure tool is on. */
  measurePoints: readonly LngLat[];
  /** A boundary is being reshaped. */
  editing: boolean;
  satelliteFailed: boolean;
  /** The browser could not give the commander's position. */
  locationFailed: boolean;
}

/** Short messages over the map: how to draw a polygon, and that the satellite imagery did not load. */
export function MapNotices({ tool, measurePoints, editing, satelliteFailed, locationFailed }: MapNoticesProps) {
  return (
    <>
      {satelliteFailed && (
        <p className={styles.hint} role="status">
          תמונות הלוויין לא נטענו. המפה חזרה לתצוגת מפה.
        </p>
      )}
      {locationFailed && (
        <p className={styles.hint} role="status">
          לא ניתן לקבל את המיקום שלך. בדוק שהדפדפן מורשה לגשת למיקום.
        </p>
      )}
      {(tool === 'rectangle' || tool === 'circle') && !editing && (
        <p className={styles.hint}>
          {tool === 'rectangle'
            ? 'לחץ על פינה אחת ואז על הפינה הנגדית. Escape מבטל.'
            : 'לחץ על מרכז העיגול ואז על נקודה על היקפו. Escape מבטל.'}
        </p>
      )}
      {tool === 'measure' && <MeasureNotice points={measurePoints} />}
      {tool === 'polygon' && !editing && (
        <p className={styles.hint}>
          לחץ על המפה להוספת נקודות. לחץ על הנקודה הראשונה או על Enter לסגירה. Escape מבטל את הנקודה האחרונה.
        </p>
      )}
    </>
  );
}
