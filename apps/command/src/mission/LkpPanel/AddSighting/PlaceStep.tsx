import { formatLatLng, type LngLat } from '@trace/geo';
import styles from './AddSighting.module.css';

interface PlaceStepProps {
  position: LngLat | null;
  error?: string;
}

/** Step 1: the commander clicks the map; the panel says what to do and shows the spot once it is chosen. */
export function PlaceStep({ position, error }: PlaceStepProps) {
  return (
    <div className={styles.place} data-placed={position ? 'true' : undefined}>
      <div className={styles.placeHead}>{position ? 'המיקום נבחר' : 'לחצו על המפה במקום התצפית'}</div>
      <p className={styles.hint}>
        {position ? 'לחצו שוב על המפה כדי להזיז את הסמן.' : 'הסמן יופיע במקום שבחרתם, ואפשר להזיז אותו אחר כך.'}
      </p>
      {position && (
        <span className={styles.coordinates} dir="ltr">
          {formatLatLng(position)}
        </span>
      )}
      {error && !position && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
