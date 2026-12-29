import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useActivityOver } from '.';
import { useSession } from '../session';

beforeEach(() => useSession.setState(useSession.getInitialState()));

describe('useActivityOver', () => {
  it('is true once the commander removed the searcher', () => {
    const { result } = renderHook(() => useActivityOver());
    expect(result.current).toBe(false);
    act(() => useSession.setState({ assignmentNotice: { kind: 'ended', polygonId: null } }));
    expect(result.current).toBe(true);
  });

  it('is true once the searcher finished', () => {
    const participation = { id: 'p', callsign: 1, status: 'ended', polygonId: null, taskStatus: null } as const;
    useSession.setState({ participation });
    const { result } = renderHook(() => useActivityOver());
    expect(result.current).toBe(true);
  });
});
