import { formatItm, formatLatLng, toItm, type LngLat } from '@trace/geo';
import type { ThemeId } from '@trace/design';
import type { MapView, TerrainOptions } from '@trace/map';
import type { ReactNode } from 'react';
import { MapLayersControl } from '../MapLayersControl';
import type { ProbabilityControl } from '../MapLayersControl/ProbabilityToggles';
import { AddMenu } from '../AddMenu';
import { MapToolbar, type MapTool } from '../MapToolbar';
import { useDrawRequest, type DrawRequest } from './useDrawRequest';
import { NavControls, type NavControlsProps } from './NavControls';
import styles from './MissionMap.module.css';

export interface AddActions {
  onSighting?: () => void;
  onSmartSplit?: () => void;
  /** Another page asked to draw a new area: the drawing tool turns on once, if drawing is possible. */
  drawRequest?: DrawRequest;
}

interface MapControlsProps {
  tool: MapTool;
  onToolChange: (tool: MapTool) => void;
  drawingDisabled: boolean;
  measureDisabled: boolean;
  /** What the "+" menu can add; an action without a handler is disabled. */
  add: AddActions;
  terrain: TerrainOptions;
  onTerrainChange: (terrain: TerrainOptions) => void;
  /** The probability map's layers, when the map has one. */
  probability?: ProbabilityControl;
  view: MapView;
  onViewChange: (view: MapView) => void;
  themeId: ThemeId;
  /** A satellite image tile for the layer picker, when the provider has imagery. */
  satelliteTile: string | undefined;
  nav: NavControlsProps;
  /** The probability map's tools, in the navigation column, and whether one of them is on. */
  navTools?: ReactNode;
  navToolsActive?: boolean;
  /** Where the pointer is on the map, if it is over it. */
  cursor: LngLat | null;
}

/** The map's tools, navigation column and the coordinates under the pointer. */
export function MapControls({
  tool,
  onToolChange,
  drawingDisabled,
  measureDisabled,
  add,
  terrain,
  onTerrainChange,
  probability,
  view,
  onViewChange,
  themeId,
  satelliteTile,
  nav,
  navTools,
  navToolsActive,
  cursor,
}: MapControlsProps) {
  useDrawRequest(add.drawRequest, drawingDisabled, () => onToolChange('polygon'));
  return (
    <>
      {tool !== 'select' && (
        <div className={styles.toolbar}>
          <MapToolbar tool={tool} onToolChange={onToolChange} />
        </div>
      )}

      <div className={styles.add}>
        <AddMenu
          onSearchArea={drawingDisabled ? undefined : () => onToolChange('polygon')}
          onMeasure={measureDisabled ? undefined : () => onToolChange('measure')}
          onSmartSplit={
            add.onSmartSplit &&
            (() => {
              onToolChange('select');
              add.onSmartSplit?.();
            })
          }
          onSighting={
            add.onSighting &&
            (() => {
              onToolChange('select');
              add.onSighting?.();
            })
          }
        />
      </div>

      <NavControls {...nav} tools={navTools} toolsActive={navToolsActive} />

      <div className={styles.layers}>
        <MapLayersControl
          view={view}
          onChange={onViewChange}
          themeId={themeId}
          satelliteTile={satelliteTile}
          terrain={terrain}
          onTerrainChange={onTerrainChange}
          probability={probability}
        />
      </div>

      {cursor && (
        <output className={styles.coords} aria-live="off">
          <span dir="ltr">{formatLatLng(cursor)}</span>
          <span className={styles.itm}>ITM {formatItm(toItm(cursor))}</span>
        </output>
      )}
    </>
  );
}
