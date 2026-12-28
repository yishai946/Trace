import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { isIsraelDateTimeInFuture } from '@trace/domain';
import type { Place } from '../../../map/geocoding';
import { PlaceSearch } from '../../../map/PlaceSearch';
import { NowStrip } from '../NowStrip';
import type { NewMissionForm } from '../newMissionForm';
import type { PointKind } from '../useNewMissionForm';
import { CoordinateEntry } from './CoordinateEntry';
import { GroundNote } from './GroundNote';
import styles from './LocationStep.module.css';
import { PointCard } from './PointCard';
import { TimeChoice } from './TimeChoice';

interface LocationStepProps {
  provider: MapProvider;
  form: NewMissionForm;
  active: PointKind | null;
  onActivate: (kind: PointKind) => void;
  onPoint: (kind: PointKind, point: LngLat) => void;
  onPlaceFound: (place: Place) => void;
  onTime: (value: string) => void;
}

function nowText(form: NewMissionForm, active: PointKind | null) {
  if (active === 'lkp') return 'לחצו על המפה: איפה הנעדר נראה לאחרונה?';
  if (active === 'rally') return 'עכשיו נקודת הכינוס: לחצו על המפה';
  return form.lkp && !form.lkpObservedAt ? 'מתי הנעדר נראה לאחרונה?' : 'הנקודות מסומנות';
}

/** How the search names each point, and what choosing a place does when no point is waiting for one. */
const SEARCH = {
  lkp: { hint: 'יסמן את נקודת הנראה לאחרונה', label: 'חיפוש מקום לנקודת הנראה לאחרונה' },
  rally: { hint: 'יסמן את נקודת הכינוס', label: 'חיפוש מקום לנקודת הכינוס' },
  none: { hint: 'יזיז את המפה בלבד', label: 'חיפוש מקום או כתובת' },
} as const;

/**
 * Step 1: where. One search and one coordinate entry set the active point; the cards say which one that is, and the map
 * cursor says what a click will set. The time of the last sighting and the ground type appear with the point.
 */
export function LocationStep({ provider, form, active, onActivate, onPoint, onPlaceFound, onTime }: LocationStepProps) {
  const search = SEARCH[active ?? 'none'];
  const set = (point: LngLat) => active && onPoint(active, point);
  return (
    <>
      <NowStrip>{nowText(form, active)}</NowStrip>
      <div className={styles.find}>
        <span className={styles.findLabel}>{`חיפוש מקום או כתובת (${search.hint})`}</span>
        <PlaceSearch
          provider={provider}
          label={search.label}
          placeholder="חפשו מקום או כתובת…"
          fullWidth
          onSelect={(place) => {
            set(place.center);
            onPlaceFound(place);
          }}
        />
        {active && <CoordinateEntry kind={active} onChange={set} />}
      </div>
      <PointCard kind="lkp" point={form.lkp} active={active === 'lkp'} onActivate={() => onActivate('lkp')}>
        <div className={styles.extra}>
          <TimeChoice
            value={form.lkpObservedAt}
            onChange={onTime}
            inTheFuture={isIsraelDateTimeInFuture(form.lkpObservedAt)}
          />
          {form.lkp && <GroundNote point={form.lkp} />}
        </div>
      </PointCard>
      <PointCard kind="rally" point={form.rally} active={active === 'rally'} onActivate={() => onActivate('rally')} />
    </>
  );
}
