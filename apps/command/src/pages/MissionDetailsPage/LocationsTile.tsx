import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { DestinationPoint } from '../../mission/ProfileFields/DestinationPoint';
import { formatCoordinate } from '../NewMissionPage/newMissionForm';
import { LocationsMap } from './LocationsMap';
import type { MissionDetailsForm } from './missionDetailsForm';
import { blockEnterSubmit } from './blockEnterSubmit';
import styles from './MissionDetailsPage.module.css';

interface LocationsTileProps {
  mission: Mission;
  form: MissionDetailsForm;
  readOnly: boolean;
  update: (changes: Partial<MissionDetailsForm>) => void;
  /** The map and its theme; without them there is no map and the destination cannot be set. */
  map?: { provider: MapProvider; themeId: ThemeId };
  /** The rally point card (UC-C05), which edits through the mission, so the caller builds it. */
  rally?: ReactNode;
}

/**
 * "מיקומים": a small map with the rally point and the destination, then how to change each: the rally point card, and
 * the destination (#945) with its place search, coordinates and a click on a map.
 */
export function LocationsTile({ mission, form, readOnly, update, map, rally }: LocationsTileProps) {
  const heading = useId();
  const [editing, setEditing] = useState(false);
  const rallyPoint = mission.rallyPoint.coordinates;
  const destination = form.destinationPosition;
  const named = form.destination;
  if (!rally && !map) return null;
  return (
    <section className={`${styles.tile} ${styles.locations}`} role="group" aria-labelledby={heading}>
      <h2 id={heading} className={styles.cardTitle}>
        מיקומים
      </h2>
      {map && (
        <LocationsMap provider={map.provider} themeId={map.themeId} rally={rallyPoint} destination={destination} />
      )}
      {rally && (
        <div className={styles.locationRow} onKeyDown={blockEnterSubmit}>
          {rally}
        </div>
      )}
      {map && (
        <div className={styles.locationRow} onKeyDown={blockEnterSubmit}>
          {editing && !readOnly ? (
            <>
              <DestinationPoint
                {...map}
                name={named}
                point={destination}
                onChange={update}
                readOnly={readOnly}
                near={(mission.lkp?.position ?? mission.rallyPoint).coordinates}
              />
              <Button size="sm" onPress={() => setEditing(false)}>
                סיום עריכה
              </Button>
            </>
          ) : (
            <div className={styles.destinationSummary} role="group" aria-label="יעד">
              <div>
                <span className={styles.destinationLabel}>מיקום היעד</span>
                <span className={styles.destinationText} dir="ltr">
                  {destination ? `${formatCoordinate(destination[1])}, ${formatCoordinate(destination[0])}` : 'לא נקבע'}
                </span>
                {named && <span className={styles.destinationLabel}>{named}</span>}
              </div>
              {!readOnly && (
                <Button size="sm" onPress={() => setEditing(true)}>
                  {destination || named ? 'שינוי' : 'הגדרה'}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
