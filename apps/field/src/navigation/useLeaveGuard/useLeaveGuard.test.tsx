import { renderHook } from '@testing-library/react';
import { Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ canGoBack: true, back: vi.fn(), usePreventRemove: vi.fn() }));
vi.mock('expo-router', () => ({
  useRouter: () => ({ back: nav.back, canGoBack: () => nav.canGoBack }),
  usePreventRemove: nav.usePreventRemove,
}));
vi.unmock('.');

const { useLeaveGuard } = await import('.');

const release = vi.fn();
const repeat = vi.fn();
const onBlocked = vi.fn();
/** The navigator holds the screen: what `onBlocked` got as the way to leave. */
function block(): (() => void) | undefined {
  const { result } = renderHook(() => useLeaveGuard(true, onBlocked));
  expect(result.current).toBe(release);
  const [prevent, callback] = nav.usePreventRemove.mock.lastCall!;
  expect(prevent).toBe(true);
  callback({ repeat });
  return onBlocked.mock.lastCall?.[0];
}

beforeEach(() => {
  nav.canGoBack = true;
  nav.usePreventRemove.mockReturnValue(release);
  vi.clearAllMocks();
});
afterEach(() => {
  Platform.OS = 'web';
});

describe('useLeaveGuard', () => {
  it('hands over the blocked action on a phone', () => {
    Platform.OS = 'android';
    expect(block()).toBe(repeat);
  });

  it('leaves by going back in a browser, so the history gets no second entry', () => {
    block()!();
    expect(nav.back).toHaveBeenCalledTimes(1);
    expect(repeat).not.toHaveBeenCalled();
  });

  it('repeats the blocked action when there is nothing to go back to', () => {
    nav.canGoBack = false;
    expect(block()).toBe(repeat);
  });
});
