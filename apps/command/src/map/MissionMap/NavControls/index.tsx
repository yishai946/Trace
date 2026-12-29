import { useState, type ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Tip } from '../../../components/Tip';
import { Compass } from '../Compass';
import { ActionButton } from '../../ToolButton/ActionButton';
import styles from './NavControls.module.css';

export interface NavControlsProps {
  /** The map's rotation in degrees; the compass needle turns against it. */
  bearing: number;
  /** Turns the map back to north and level. */
  onResetNorth: () => void;
  /** Turns the map by 90 degrees (negative: left). */
  onTurn: (degrees: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  /** Each jump button is disabled when its action is missing: no position permission, no LKP, no rally point. */
  onMyLocation: (() => void) | undefined;
  /** The position is being found. */
  locating: boolean;
  onLkp: (() => void) | undefined;
  onRally: (() => void) | undefined;
  /** More tools at the end of the unfolding ones: the probability map's two. */
  tools?: ReactNode;
  /** One of them is on: the tab says so, also while they are folded away. */
  toolsActive?: boolean;
}

const MORE_ID = 'map-nav-more';

const icon = (children: ReactNode) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

/**
 * Google Maps-style column. Three of its tools stay in view (my location and the zoom); a small tab on the column's top edge
 * unfolds the rest upward with an animation (none under reduced motion): the compass, the jumps to the LKP and the
 * rally point, and the probability map's tools. The tab stays on the top edge, open or closed. Closed, those tools stay in the page only to fold away,
 * inert and hidden from assistive technology.
 */
export function NavControls({
  bearing,
  onResetNorth,
  onTurn,
  locating,
  onZoomIn,
  onZoomOut,
  onMyLocation,
  onLkp,
  onRally,
  tools,
  toolsActive,
}: NavControlsProps) {
  const [more, setMore] = useState(false);
  return (
    <div className={styles.nav} role="group" aria-label="ניווט במפה" data-map-tools={more ? 'open' : 'closed'}>
      <Tip label={more ? 'פחות כלים' : 'עוד כלים'} placement="start">
        <Button
          className={styles.tab}
          aria-label={more ? 'פחות כלים' : 'עוד כלים'}
          aria-expanded={more}
          aria-controls={MORE_ID}
          data-active={toolsActive || undefined}
          aria-description={toolsActive ? 'כלי פעיל' : undefined}
          onPress={() => setMore((open) => !open)}
        >
          {icon(<path className={styles.chevron} d="M6 15l6-6 6 6" strokeLinecap="round" />)}
        </Button>
      </Tip>
      <div className={styles.column}>
        <div id={MORE_ID} className={styles.more} data-open={more} inert={!more} aria-hidden={!more}>
          <div className={styles.moreTools}>
            <Compass bearing={bearing} onResetNorth={onResetNorth} onTurn={onTurn} />
            <ActionButton large tipPlacement="start" aria-label="נראה לאחרונה" isDisabled={!onLkp} onPress={onLkp}>
              {icon(
                <>
                  <path d="M12 21s-6-5.6-6-10a6 6 0 0112 0c0 4.4-6 10-6 10z" />
                  <circle cx="12" cy="11" r="2" />
                </>,
              )}
            </ActionButton>
            <ActionButton large tipPlacement="start" aria-label="נקודת כינוס" isDisabled={!onRally} onPress={onRally}>
              {icon(<path d="M6 21V4M6 4h11l-2 4 2 4H6" />)}
            </ActionButton>
            {tools}
          </div>
        </div>
        <ActionButton
          large
          tipPlacement="start"
          aria-label="המיקום שלי"
          isDisabled={!onMyLocation}
          isPending={locating}
          onPress={onMyLocation}
        >
          {icon(
            <>
              <circle cx="12" cy="12" r="3" />
              <circle cx="12" cy="12" r="7" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            </>,
          )}
        </ActionButton>
        <ActionButton large tipPlacement="start" aria-label="התקרב" onPress={onZoomIn}>
          {icon(<path d="M12 5v14M5 12h14" />)}
        </ActionButton>
        <ActionButton large tipPlacement="start" aria-label="התרחק" onPress={onZoomOut}>
          {icon(<path d="M5 12h14" />)}
        </ActionButton>
      </div>
    </div>
  );
}
