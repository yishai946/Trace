import { act, render } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as WebMissionMap from '.';
import { toMissionArea } from '../../mission/missionArea';
import { usePreferences } from '../../state/preferences';
import { ThemeProvider } from '../../theme';

const nativeMaps = vi.hoisted(() => ({ created: 0 }));

// The phone's location is not part of this: its hook loads native modules.
vi.mock('./useCenterOnMe', () => ({
  useCenterOnMe: () => ({ locateError: null, locating: false, showsUser: false, centerOnMe: vi.fn() }),
}));
// The heading comes from the compass, which loads native modules too.
vi.mock('./UserDot/useHasHeading', () => ({ useHasHeading: () => false }));

vi.mock('./UserDot', () => ({ UserDot: () => null }));

vi.mock('../../map/provider', async () => {
  const { maptilerProvider, reliefTerrain } = await import('@trace/map');
  function FakeMap({ children }: { children: ReactNode }) {
    useEffect(() => {
      nativeMaps.created += 1;
    }, []);
    return <div>{children}</div>;
  }
  const mapLibre = { Map: FakeMap, Camera: () => null, Marker: () => null, NativeUserLocation: () => null };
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
});
