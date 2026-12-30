// @vitest-environment jsdom
import type { LngLat } from '@trace/geo';
import { emptyMissionMapData } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';
import type { MapTool } from '../../MapToolbar';
import { bindMapEvents } from './index';

type Handler = (e: { lngLat: { lng: number; lat: number }; point: { x: number; y: number } }) => void;

/** A map whose every click lands inside the polygon `p1`, with Terra Draw's tool switch in between press and click. */
function setup({ tool, placing = false, symbol }: { tool: MapTool; placing?: boolean; symbol?: string }) {
  const canvas = document.createElement('canvas');
  const clicks: Handler[] = [];
  const map = {
    on: (type: string, ...rest: unknown[]) => {
      const handler = rest.at(-1);
      if (type === 'click' && rest.length === 1 && typeof handler === 'function') clicks.push(handler as Handler);
    },
    getCanvas: () => canvas,
    queryRenderedFeatures: (_point: unknown, { layers }: { layers: string[] }) =>
      symbol && layers.includes(symbol)
        ? [{ layer: { id: symbol }, properties: { id: 'old' } }]
        : layers.includes('mission-polygon-fill')
          ? [{ layer: { id: 'mission-polygon-fill' }, properties: { id: 'p1' } }]
          : [],
  } as unknown as MapLibreMap;
  const toolRef = { current: tool };
  const onSelect = vi.fn();
  const onMapClick = vi.fn<(point: LngLat) => void>();
  const onLkpPick = vi.fn();
  bindMapEvents(
    map,
    {
      dataRef: { current: emptyMissionMapData },
      toolRef,
      editFeatureRef: { current: null },
      onMapClickRef: { current: placing ? onMapClick : undefined },
      onPointSelectRef: { current: undefined },
      onSelectRef: { current: onSelect },
      onLkpPickRef: { current: onLkpPick },
    },
    () => {},
  );
  /** A press and release: the tool may end on the release, before the map reports the click. */
  const click = (toolOnRelease: MapTool = toolRef.current) => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }));
    toolRef.current = toolOnRelease;
    for (const handler of clicks) handler({ lngLat: { lng: 35.1, lat: 32.1 }, point: { x: 10, y: 10 } });
  };
  return { click, onSelect, onMapClick, onLkpPick };
}

describe('bindMapEvents', () => {
  it('puts the last-seen label away on any click, and picks the point of a click on one', () => {
    const elsewhere = setup({ tool: 'select' });
    elsewhere.click();
    expect(elsewhere.onLkpPick.mock.calls).toEqual([[null]]);

    const onPoint = setup({ tool: 'select', symbol: 'mission-lkp-history' });
    onPoint.click();
    expect(onPoint.onLkpPick.mock.calls).toEqual([[null], ['old']]);
  });

  it('selects the polygon under a click of the selection tool', () => {
    const { click, onSelect } = setup({ tool: 'select' });
    click();
    expect(onSelect).toHaveBeenCalledWith('p1');
  });

  it('places the point when a point is being placed inside a polygon (rally point, sighting, found location)', () => {
    const { click, onSelect, onMapClick } = setup({ tool: 'select', placing: true });
    click();
    expect(onMapClick).toHaveBeenCalledWith([35.1, 32.1]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each<MapTool>(['polygon', 'rectangle', 'circle', 'measure'])(
    'leaves a click inside a polygon to the %s tool',
    (tool) => {
      const { click, onSelect } = setup({ tool });
      click();
      expect(onSelect).not.toHaveBeenCalled();
    },
  );

  it.each<MapTool>(['polygon', 'rectangle', 'circle', 'measure'])(
    'does not select the polygon under the click that finishes the %s tool',
    (tool) => {
      const { click, onSelect } = setup({ tool });
      // Terra Draw finishes the shape or line on the release, and the tool goes back to selection before the click.
      click('select');
      expect(onSelect).not.toHaveBeenCalled();
    },
  );

  it('selects again on the next click after a tool finished', () => {
    const { click, onSelect } = setup({ tool: 'measure' });
    click('select');
    click();
    expect(onSelect).toHaveBeenCalledWith('p1');
  });
});
