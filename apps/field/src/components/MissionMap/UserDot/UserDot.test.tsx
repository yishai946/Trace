import { act, render } from '@testing-library/react';
import { watchHeadingAsync } from 'expo-location';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserDot } from '.';

const dot = vi.hoisted(() => vi.fn());
vi.mock('expo-location', () => ({ watchHeadingAsync: vi.fn() }));
vi.mock('../../../map/provider', () => ({
  loadMapLibre: () => ({
    NativeUserLocation: (props: { mode: string }) => {
      dot(props);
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
    vi.mocked(watchHeadingAsync).mockImplementation((callback) => {
      report = () => void callback({ trueHeading: 90, magHeading: 90, accuracy: 3 });
      return Promise.resolve({ remove });
    });
  });

  it('is a plain dot until the compass gives a reading', async () => {
    render(<UserDot />);
    await settle();
    expect(mode()).toBe('default');
    act(() => report());
    expect(mode()).toBe('heading');
  });

  it('stops listening once it knows there is a compass, since MapLibre turns the triangle itself', async () => {
    render(<UserDot />);
    await settle();
    act(() => report());
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('stays a plain dot when the compass cannot be read', async () => {
    vi.mocked(watchHeadingAsync).mockRejectedValue(new Error('no permission'));
    render(<UserDot />);
    await settle();
    expect(mode()).toBe('default');
  });

  it('stops listening when the dot goes away, even before the subscription is ready', async () => {
    const { unmount } = render(<UserDot />);
    unmount();
    await settle();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
