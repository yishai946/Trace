import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { PlacePicker, type PlaceMode } from '../../map/PlacePicker';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import styles from './ProfileFields.module.css';

export const DESTINATION_POINT_NOTE =
  'עם מיקום, היעד משמש ככיוון מהנקודה האחרונה הידועה אל היעד, בטבלת זווית הפיזור של הספר (הגזירה היא הערכה שלנו). כיוון הליכה שנקבע גובר עליו.';

interface DestinationPointProps {
  provider: MapProvider;
  point: LngLat | null;
  onChange: (point: LngLat | null) => void;
  readOnly: boolean;
}

/** Where the known destination is (#945): a place search or typed coordinates, since the profile has no map beside it. */
export function DestinationPoint({ provider, point, onChange, readOnly }: DestinationPointProps) {
  const [mode, setMode] = useState<PlaceMode>('search');
  return (
    <section className={`${styles.destination} ${styles.wide}`} aria-label="מיקום היעד">
      <h3 className={styles.destinationTitle}>מיקום היעד</h3>
      <p className={styles.destinationValue}>
        {point ? `${formatCoordinate(point[1])}, ${formatCoordinate(point[0])}` : 'לא נקבע'}
      </p>
      {!readOnly && (
        <>
          <PlacePicker
            provider={provider}
            pointName="היעד"
            point={point}
            mode={mode}
            onModeChange={setMode}
            onChange={onChange}
            mapless
          />
          {point && (
            <Button size="sm" onPress={() => onChange(null)}>
              הסר את מיקום היעד
            </Button>
          )}
        </>
      )}
      <p className={styles.destinationNote}>{DESTINATION_POINT_NOTE}</p>
    </section>
  );
}
