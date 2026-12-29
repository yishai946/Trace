import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ usePreventRemove: vi.fn() }));
vi.mock('expo-router', () => router);
vi.unmock('.');

const { useLeaveGuard } = await import('.');

describe('useLeaveGuard', () => {
  it('asks the navigator to hold the screen and hands over the way to leave', () => {
    const release = vi.fn();
    router.usePreventRemove.mockReturnValue(release);
    const onBlocked = vi.fn();
    const { result } = renderHook(() => useLeaveGuard(true, onBlocked));
    const [prevent, callback] = router.usePreventRemove.mock.calls[0]!;
    expect(prevent).toBe(true);
    const repeat = vi.fn();
    callback({ repeat });
    expect(onBlocked).toHaveBeenCalledWith(repeat);
    expect(result.current).toBe(release);
  });
});
