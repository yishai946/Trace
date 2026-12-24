import { act, render } from '@testing-library/react';
import { watchHeadingAsync } from 'expo-location';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../theme';
import { UserDot } from '.';

const dot = vi.hoisted(() => vi.fn());
const me = vi.hoisted(() => vi.fn());
const place = vi.hoisted(() => ({
  position: undefined as { coords: { longitude: number; latitude: number } } | undefined,
}));
vi.mock('expo-location', () => ({ watchHeadingAsync: vi.fn() }));
vi.mock('../../../map/provider', () => ({
  loadMapLibre: () => ({
    NativeUserLocation: (props: { mode: string }) => {
      dot(props);
      return null;
    },
    useCurrentPosition: () => place.position,
    Marker: (props: { lngLat: number[] }) => {
      me(props);
      return null;
    },
  }),
}));

const remove = vi.fn();
let report: () => void;
const settle = () => act(() => Promise.resolve());
const mode = () => dot.mock.lastCall?.[0].mode;

describe('UserDot', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    place.position = undefined;
    vi.mocked(watchHeadingAsync).mockImplementation((callback) => {
      report = () => void callback({ trueHeading: 90, magHeading: 90, accuracy: 3 });
      return Promise.resolve({ remove });
    });
  });

  it('is a plain dot until the compass gives a reading', async () => {
    render(<UserDot />, { wrapper: ThemeProvider });
    await settle();
    expect(mode()).toBe('default');
    act(() => report());
    expect(mode()).toBe('heading');
  });

  it('stops listening once it knows there is a compass, since MapLibre turns the triangle itself', async () => {
    render(<UserDot />, { wrapper: ThemeProvider });
    await settle();
    act(() => report());
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('stays a plain dot when the compass cannot be read', async () => {
    vi.mocked(watchHeadingAsync).mockRejectedValue(new Error('no permission'));
    render(<UserDot />, { wrapper: ThemeProvider });
    await settle();
    expect(mode()).toBe('default');
  });

  it('stops listening when the dot goes away, even before the subscription is ready', async () => {
    const { unmount } = render(<UserDot />, { wrapper: ThemeProvider });
    unmount();
    await settle();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('draws the dot again above the markers once the phone knows where it is', async () => {
    const { rerender } = render(<UserDot />, { wrapper: ThemeProvider });
    await settle();
    expect(me).not.toHaveBeenCalled();

    place.position = { coords: { longitude: 35, latitude: 31 } };
    rerender(<UserDot />);

    expect(me.mock.lastCall?.[0]).toMatchObject({ lngLat: [35, 31], style: { zIndex: 1000 } });
  });
});
