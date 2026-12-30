import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRejoin } from '.';
import { useSession } from '../../state/session';

const push = vi.hoisted(() => vi.fn());
vi.mock('expo-router', () => ({ useRouter: () => ({ push }) }));

describe('useRejoin', () => {
  it('fills the mission’s code into the join screen and opens it', () => {
    renderHook(() => useRejoin()).result.current('K7-4Q2');
    expect(useSession.getState().pendingJoinCode).toBe('K7-4Q2');
    expect(push).toHaveBeenCalledWith('/join', { dangerouslySingular: true });
    useSession.setState(useSession.getInitialState());
  });
});
