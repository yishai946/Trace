import type { ThemeId } from '@trace/design';
import type { MapView, TerrainOptions } from '@trace/map';
import { Button, Label, Radio, RadioGroup } from 'react-aria-components';
import { choose } from '../../choose';
import styles from './MapLayersControl.module.css';
import { MapStyleThumb, type MapStyle } from './MapStyleThumb';
import { ProbabilityToggles, type ProbabilityControl } from './ProbabilityToggles';
import { TerrainToggles } from './TerrainToggles';
import { useHoverOpen } from './useHoverOpen';
import { usePanelPlace } from './usePanelPlace';

interface MapLayersControlProps {
  view: MapView;
  onChange: (view: MapView) => void;
  themeId: ThemeId;
  /** A satellite image tile for the miniature, when the map provider has imagery. Without it satellite is off. */
  satelliteTile: string | undefined;
  terrain: TerrainOptions;
  onTerrainChange: (terrain: TerrainOptions) => void;
  /** The probability map's layers; absent where the map has none (UC-C23). */
  probability?: ProbabilityControl;
}

const STYLES = ['colorful', 'bw', 'satellite'] as const;

const NAMES: Record<MapStyle, string> = { colorful: 'צבעונית', bw: 'שחור־לבן', satellite: 'לוויין' };

const mapStyleOf = (view: MapView): MapStyle => (view.color === 'color' ? 'colorful' : 'bw');
const styleOf = (view: MapView): MapStyle => (view.base === 'satellite' ? 'satellite' : mapStyleOf(view));

/** One choice of map style, as in Google Maps: colored, black and white, or satellite. */
const viewOf = (style: MapStyle, view: MapView): MapView =>
  style === 'satellite'
    ? { ...view, base: 'satellite' }
    : { base: 'map', color: style === 'colorful' ? 'color' : 'bw' };

/** What the tile offers, as in Google Maps: satellite over a map, and the map back over satellite. */
function alternativeOf(view: MapView, satellite: boolean): MapStyle {
  if (view.base === 'satellite') return mapStyleOf(view);
  if (satellite) return 'satellite';
  return mapStyleOf(view) === 'colorful' ? 'bw' : 'colorful';
}

/**
 * The map style picker, as in Google Maps: a tile showing the other style, which a click switches to. Hovering the
 * tile, or focusing it, opens a panel beside it with every style. The panel follows the tile in the page, so Tab goes
 * through it and on; a popover dialog would take the focus and keep it.
 */
export function MapLayersControl({
  view,
  onChange,
  themeId,
  satelliteTile,
  terrain,
  onTerrainChange,
  probability,
}: MapLayersControlProps) {
  const current = styleOf(view);
  const next = alternativeOf(view, !!satelliteTile);
  const { isOpen, tileRef, close, wrapper } = useHoverOpen();
  const panelRef = usePanelPlace(isOpen, tileRef);

  return (
    <div className={styles.root} {...wrapper}>
      <Button
        ref={tileRef}
        className={styles.trigger}
        aria-label={`שכבות: עבור ל${NAMES[next]}`}
        onPress={() => onChange(viewOf(next, view))}
      >
        <MapStyleThumb style={next} themeId={themeId} satelliteTile={satelliteTile} />
        <span className={styles.caption}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" strokeLinejoin="round" />
          </svg>
          שכבות
        </span>
      </Button>
      {isOpen && (
        <div ref={panelRef} role="group" aria-label="שכבות מפה" data-layers-panel className={styles.panel}>
          <RadioGroup
            className={styles.group}
            orientation="horizontal"
            value={current}
            onChange={(picked) => onChange(viewOf(choose(STYLES, picked, current), view))}
          >
            <Label className={styles.label}>סגנון מפה</Label>
            <div className={styles.tiles}>
              {STYLES.map((style) => (
                <Radio
                  key={style}
                  value={style}
                  isDisabled={style === 'satellite' && !satelliteTile}
                  aria-label={NAMES[style]}
                  className={styles.tile}
                >
                  <MapStyleThumb style={style} themeId={themeId} satelliteTile={satelliteTile} />
                  <span className={styles.name}>{NAMES[style]}</span>
                </Radio>
              ))}
            </div>
          </RadioGroup>
          <div className={styles.columns}>
            <TerrainToggles terrain={terrain} onChange={onTerrainChange} />
            {probability && (
              <ProbabilityToggles
                {...probability}
                onRecalculate={
                  probability.onRecalculate &&
                  (() => {
                    close();
                    probability.onRecalculate?.();
                  })
                }
                onDetails={
                  probability.onDetails &&
                  (() => {
                    close();
                    probability.onDetails?.();
                  })
                }
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
