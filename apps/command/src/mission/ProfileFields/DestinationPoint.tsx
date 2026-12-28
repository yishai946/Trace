import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { PlacePicker, type PlaceMode } from '../../map/PlacePicker';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import { RallyMapDialog } from '../RallyPointCard/RallyMapDialog';
import styles from './ProfileFields.module.css';

interface DestinationPointProps {
  provider: MapProvider;
  themeId: ThemeId;
  /** The destination's name, from the questionnaire or a found place; it starts the search when no point is set. */
  name: string;
  point: LngLat | null;
  /** A changed point and, when a place was found, its name; a null point with a null name clears the destination. */
  onChange: (changes: { destinationPosition: LngLat | null; destination?: string }) => void;
  readOnly: boolean;
  /** Where the map dialog opens when no point is set yet: the last known point. */
  near: LngLat;
}

/** Where the known destination is (#945): a click on a map, a place search or typed coordinates. */
export function DestinationPoint({ provider, themeId, name, point, onChange, readOnly, near }: DestinationPointProps) {
  const [mode, setMode] = useState<PlaceMode>('search');
  const coordinates = point ? `${formatCoordinate(point[1])}, ${formatCoordinate(point[0])}` : null;
  return (
    <section className={`${styles.destination} ${styles.wide}`} aria-label="מיקום היעד">
      <h3 className={styles.destinationTitle}>מיקום היעד</h3>
      <p className={styles.destinationValue}>{coordinates ?? 'לא נקבע'}</p>
      {name && <p className={styles.destinationName}>{name}</p>}
      {!readOnly && (
        <>
          <PlacePicker
            provider={provider}
            pointName="היעד"
            point={point}
            mode={mode}
            onModeChange={setMode}
            onChange={(destinationPosition) => onChange({ destinationPosition })}
            onPlaceFound={(place) => !name && onChange({ destinationPosition: place.center, destination: place.name })}
            searchText={point ? undefined : name}
            mapless
          />
          <div className={styles.destinationActions}>
            <RallyMapDialog
              provider={provider}
              themeId={themeId}
              point={point ?? near}
              pointName="היעד"
              marker="plain"
              onPick={(destinationPosition) => onChange({ destinationPosition })}
            />
            {(point || name) && (
              <Button size="sm" onPress={() => onChange({ destinationPosition: null, destination: '' })}>
                הסר את היעד
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
