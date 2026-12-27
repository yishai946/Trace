import type { LngLat } from '@trace/geo';
import { useState } from 'react';
import { TextField } from '../../../components/TextField';
import { COORDS_ERROR } from '../../../map/PlacePicker';
import { parseLatLng } from '../newMissionForm';
import styles from './LocationStep.module.css';

/** Coordinates typed by hand, for the active point: applied when both are valid, on leaving a field or Enter. */
export function CoordinateEntry({ onChange }: { onChange: (point: LngLat) => void }) {
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [error, setError] = useState<string | null>(null);

  const commit = () => {
    if (!lat.trim() || !lng.trim()) return;
    const point = parseLatLng(lat, lng);
    setError(point ? null : COORDS_ERROR);
    if (point) onChange(point);
  };
  const keys = { onBlur: commit, onKeyDown: (e: { key: string }) => e.key === 'Enter' && commit() };
  return (
    <details className={styles.details}>
      <summary>הזנת קואורדינטות</summary>
      <div className={styles.coordsRow}>
        <TextField label="קו רוחב" ltr inputMode="decimal" value={lat} onChange={setLat} {...keys} />
        <TextField label="קו אורך" ltr inputMode="decimal" value={lng} onChange={setLng} {...keys} />
      </div>
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </details>
  );
}
