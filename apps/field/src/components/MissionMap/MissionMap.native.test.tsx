import { act, render } from '@testing-library/react';
import { useEffect, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as WebMissionMap from '.';
import type { MissionPolygon } from '@trace/schemas';
import { toMissionArea } from '../../mission/missionArea';
import { usePreferences } from '../../state/preferences';
import { ThemeProvider } from '../../theme';
import { useMapFocus } from './mapFocus';

const nativeMaps = vi.hoisted(() => ({
  created: 0,
  style: undefined as unknown,
  markers: undefined as unknown,
  camera: undefined as unknown,
  easeTo: vi.fn(),
}));

// The phone's location is not part of this: its hook loads native modules.
vi.mock('./useCenterOnMe', () => ({
  useCenterOnMe: () => ({ locateError: null, locating: false, showsUser: false, centerOnMe: vi.fn() }),
}));
// The heading comes from the compass, which loads native modules too.
vi.mock('./UserDot/useHasHeading', () => ({ useHasHeading: () => false }));

vi.mock('./UserDot', () => ({ UserDot: () => null }));

vi.mock('../../map/provider', async () => {
  const { maptilerProvider, reliefTerrain } = await import('@trace/map');
  function FakeMap({ children, mapStyle }: { children: ReactNode; mapStyle: unknown }) {
    nativeMaps.style = mapStyle;
    useEffect(() => {
      nativeMaps.created += 1;
    }, []);
    return <div>{children}</div>;
  }
  function GeoJSONSource({ data }: { data: unknown }) {
    nativeMaps.markers = data;
    return null;
  }
  const mapLibre = {
    GeoJSONSource,
    Layer: () => null,
    Map: FakeMap,
    Camera: ({ ref, ...props }: { ref?: Ref<unknown> }) => {
      nativeMaps.camera = props;
      useImperativeHandle(ref, () => ({ easeTo: nativeMaps.easeTo }));
      return null;
    },
    Marker: () => null,
    NativeUserLocation: () => null,
  };
  return { loadMapLibre: () => mapLibre, mapProvider: maptilerProvider('key'), mapTerrain: reliefTerrain };
});

// The extension picks the Android and iOS map, which the tests would otherwise resolve to `index.web.tsx`.
const nativeFile = './index.tsx';
const { MissionMap }: typeof WebMissionMap = await import(/* @vite-ignore */ nativeFile);

describe('MissionMap on Android and iOS', () => {
  afterEach(() => usePreferences.setState({ themePreference: 'system' }));

  it('makes a new native map when the theme changes, so the labels do not turn into black blocks', () => {
    usePreferences.setState({ themePreference: 'day' });
    const { rerender } = render(<MissionMap area={toMissionArea([])} />, { wrapper: ThemeProvider });
    rerender(<MissionMap area={toMissionArea([])} />);
    expect(nativeMaps.created).toBe(1);

    act(() => usePreferences.getState().setThemePreference('night'));
    expect(nativeMaps.created).toBe(2);
  });

  it('moves the sighting without loading the style again', () => {
    const area = toMissionArea([]);
    const at = (lng: number) => <MissionMap area={area} marker={{ position: [lng, 31], label: 'תצפית' }} />;
    const { rerender } = render(at(35), { wrapper: ThemeProvider });
    const style = nativeMaps.style;

    rerender(at(35.1));

    expect(nativeMaps.style).toBe(style);
    expect(nativeMaps.markers).toMatchObject({ features: [{ geometry: { coordinates: [35.1, 31] } }] });
  });

  describe('first frame (#571)', () => {
    const square = (id: string, west: number): MissionPolygon => ({
      id,
      name: id,
      status: 'active',
      coverage: 0,
      missionId: 'm1',
      activeSearchers: 0,
      createdAt: '2026-12-25T08:00:00Z',
      updatedAt: '2026-12-25T08:00:00Z',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [west, 31],
            [west + 0.01, 31],
            [west + 0.01, 31.01],
            [west, 31.01],
            [west, 31],
          ],
        ],
      },
    });
    const polygons = [square('mine', 35), square('other', 35.5)];

    it("frames the searcher's own polygon, not everything the mission shows", () => {
      render(<MissionMap area={toMissionArea(polygons, undefined, 'mine')} />, { wrapper: ThemeProvider });
      expect(nativeMaps.camera).toMatchObject({ bounds: [35, 31, 35.01, 31.01] });
    });

    it('frames the whole mission area while the searcher has no polygon', () => {
      render(<MissionMap area={toMissionArea(polygons)} />, { wrapper: ThemeProvider });
      expect(nativeMaps.camera).toMatchObject({ bounds: [35, 31, 35.51, 31.01] });
    });
  });

  it('moves only the mission map to a point asked for, not a map opened to place a sighting (#1139)', () => {
    useMapFocus.getState().focus([35, 31]);
    const area = toMissionArea([]);
    const { unmount } = render(<MissionMap area={area} />, { wrapper: ThemeProvider });
    expect(nativeMaps.easeTo).not.toHaveBeenCalled();
    unmount();
    render(<MissionMap area={area} controls />, { wrapper: ThemeProvider });
    expect(nativeMaps.easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: [35, 31] }));
    useMapFocus.setState({ target: null });
  });
});
