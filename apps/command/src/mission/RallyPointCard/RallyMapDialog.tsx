import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import { emptyMissionMapData, type MapProvider } from '@trace/map';
import { useMemo, useState } from 'react';
import { Dialog, DialogTrigger, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../components/Button';
import { MissionMap } from '../../map/MissionMap';
import styles from './RallyMapDialog.module.css';

interface RallyMapDialogProps {
  provider: MapProvider;
  themeId: ThemeId;
  /** The rally point the mission has now: the map opens on it. */
  point: LngLat;
  /** The commander picked a place on the map. */
  onPick: (point: LngLat) => void;
  isDisabled?: boolean;
  /** What is being placed, in the dialog's title; the rally point by default. */
  pointName?: string;
  /** The rally point has its flag; any other point shows as a plain marker, so it is not taken for the rally point. */
  marker?: 'rally' | 'plain';
}

/** Picks the rally point by a click on a map in a dialog, since the details page has no map (UC-C05, decision 91). */
export function RallyMapDialog({
  provider,
  themeId,
  point,
  onPick,
  isDisabled,
  pointName = 'נקודת הכינוס',
  marker = 'rally',
}: RallyMapDialogProps) {
  const [chosen, setChosen] = useState<LngLat | null>(null);
  const data = useMemo(() => {
    const shown = chosen ?? point;
    return marker === 'rally'
      ? { ...emptyMissionMapData, rally: shown }
      : { ...emptyMissionMapData, sightings: [{ id: 'chosen', position: shown, label: '' }] };
  }, [chosen, point, marker]);
  return (
    <DialogTrigger onOpenChange={(open) => open && setChosen(null)}>
      <Button size="sm" isDisabled={isDisabled}>
        {marker === 'rally' ? 'בחירה על המפה' : `בחירת ${pointName} על המפה`}
      </Button>
      <ModalOverlay className={styles.overlay} isDismissable>
        <Modal className={styles.modal}>
          <Dialog className={styles.dialog} aria-label={`בחירת ${pointName} על המפה`}>
            {({ close }) => (
              <>
                <h2 className={styles.title}>{`לחצו על המפה למיקום ${pointName}`}</h2>
                <div className={styles.map}>
                  <MissionMap
                    provider={provider}
                    themeId={themeId}
                    data={data}
                    initialView={{ center: point, zoom: 14 }}
                    onMapClick={setChosen}
                  />
                </div>
                <div className={styles.actions}>
                  <Button
                    variant="primary"
                    isDisabled={!chosen}
                    onPress={() => {
                      if (chosen) onPick(chosen);
                      close();
                    }}
                  >
                    בחירת הנקודה
                  </Button>
                  <Button onPress={close}>ביטול</Button>
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
