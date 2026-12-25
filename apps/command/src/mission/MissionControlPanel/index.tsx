import { canEndMissionLocated } from '@trace/domain';
import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import type { EndMissionLocatedBody, Mission, StopMissionBody } from '@trace/schemas';
import { Button } from '../../components/Button';
import type { Place } from '../../map/geocoding';
import type { PlaceMode } from '../../map/PlacePicker';
import { MissionStatusBadge } from '../MissionStatusBadge';
import { EndActions } from './EndActions';
import { EndBlocked } from './EndBlocked';
import { EndChooser } from './EndChooser';
import { EndedFacts } from './EndedFacts';
import { PauseCard } from './PauseCard';
import { usePanelFocus } from './usePanelFocus';
import styles from './MissionControlPanel.module.css';

interface MissionControlPanelProps {
  mission: Mission;
  provider: MapProvider;
  /** Where the missing person was found: set by a click on the map, a search or coordinates. */
  point: LngLat | null;
  mode: PlaceMode;
  onModeChange: (mode: PlaceMode) => void;
  onPoint: (point: LngLat) => void;
  /** Which way of ending the commander chose: the map shows the found spot only for "הנעדר אותר". */
  onWayChange?: (way: 'located' | 'stopped') => void;
  onPlaceFound: (place: Place) => void;
  /** The mission is being ended. */
  busy: boolean;
  /** Why the last attempt failed. */
  error: string | null;
  /** No connection: the mission cannot be ended now. */
  offline: boolean;
  /** Names of the searchers who have not ended their activity: the end ends it first (decision 102). */
  inField?: string[];
  /** Whose SOS is still active: the mission cannot end until it is closed (#800). */
  sosActive?: string[];
  /** Called with a valid form once the commander confirmed. */
  onEnd: (body: EndMissionLocatedBody) => void;
  /** Called with a reason once the commander confirmed stopping the search. */
  onStop: (body: StopMissionBody) => void;
  /** Called once the commander confirmed pausing the search (UC-C15). */
  onPause: () => void;
  onResume: () => void;
  onEdit: () => void;
  /** Closes the panel that floats over the map. Without it the panel is a part of the mission details: no close button, no map. */
  onClose?: () => void;
  /** The pause banner led here: a paused mission's resume button takes focus. */
  focusPause?: boolean;
}

const STATUS_LABELS = {
  active: 'פעיל',
  paused: 'מושהה',
  ended_located: 'הסתיים: הנעדר אותר',
  ended_stopped: 'הסתיים: הופסק',
} as const;

/**
 * The mission control panel: the mission's state, pausing, and how it ends: "הנעדר אותר" or stopping the search.
 * Over the map (wireframe Cd13) the ways to end are a choice with its form; in the mission details (no `onClose`)
 * they are two buttons, each confirmed in a dialog (the approved proposal).
 */
export function MissionControlPanel({
  mission,
  onClose,
  onStop,
  onPause,
  onResume,
  onWayChange,
  focusPause,
  sosActive = [],
  ...form
}: MissionControlPanelProps) {
  const { located, stopped } = mission;
  const inDetails = !onClose;
  const { heading, onKeyDown } = usePanelFocus(onClose);
  return (
    // The handler only catches Escape bubbling up from the panel's own controls.
    <section
      className={styles.panel}
      aria-label="בקרת מסע"
      onKeyDown={onKeyDown}
      data-in-details={inDetails || undefined}
    >
      <div className={styles.head}>
        <h2 className={styles.title} ref={heading} tabIndex={-1}>
          בקרת מסע
        </h2>
        {inDetails ? (
          <MissionStatusBadge status={mission.status} />
        ) : (
          <span className={styles.badge}>מצב: {STATUS_LABELS[mission.status]}</span>
        )}
        {onClose && (
          <Button variant="icon" aria-label="סגור" onPress={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </Button>
        )}
      </div>
      <div className={styles.body}>
        <PauseCard
          status={mission.status}
          busy={form.busy}
          offline={form.offline}
          onPause={onPause}
          onResume={onResume}
          focusResume={focusPause}
        />
        {located || stopped ? (
          <EndedFacts located={located} stopped={stopped} />
        ) : !canEndMissionLocated(mission.status) ? (
          <p className={styles.hint}>המסע הסתיים ונשמר לקריאה בלבד.</p>
        ) : sosActive.length > 0 ? (
          <EndBlocked names={sosActive} />
        ) : inDetails ? (
          <EndActions {...form} onStop={onStop} />
        ) : (
          <EndChooser {...form} onStop={onStop} onWayChange={onWayChange} />
        )}
      </div>
    </section>
  );
}
