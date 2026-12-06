import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSightingPanel } from './useSightingPanel';

const create = vi.fn();
const decide = vi.fn();
vi.mock('../../mission/missionQueries', () => ({
  useSightingMutations: () => ({ create, decide, isPending: false }),
}));

const body = {
  source: 'self' as const,
  position: { type: 'Point' as const, coordinates: [35.1, 31.7] as [number, number] },
  observedAt: '2026-11-08T06:10:00Z',
  description: '',
};

/** The create mutation succeeds with a sighting that is, or is not, newer than the current last-seen point. */
const saveWith = (lkpCandidate: boolean) =>
  create.mockImplementation((_body, { onSuccess, onSettled }) => {
    onSuccess({ id: 's1', lkpCandidate });
    onSettled();
  });

beforeEach(() => {
  create.mockReset();
  decide.mockReset();
});

describe('useSightingPanel adding as the last-seen point', () => {
  it('accepts the new sighting as the LKP when it is newer', () => {
    saveWith(true);
    const { result } = renderHook(() => useSightingPanel('m1'));
    act(() => result.current.startAdd());
    act(() => result.current.place([35.1, 31.7]));
    act(() => result.current.submit(body, true));
    expect(decide).toHaveBeenCalledWith({ sightingId: 's1', decision: 'accepted' }, expect.anything());
    expect(result.current.error).toBeNull();
  });

  it('keeps the sighting and says why it did not become the LKP when it is not newer', () => {
    saveWith(false);
    const { result } = renderHook(() => useSightingPanel('m1'));
    act(() => result.current.startAdd());
    act(() => result.current.submit(body, true));
    expect(decide).not.toHaveBeenCalled();
    expect(result.current.error).toContain('לא הפכה לנקודה האחרונה');
    expect(result.current.selectedId).toBe('s1');
  });

  it('leaves the LKP alone for a plain sighting, which stays a suggestion', () => {
    saveWith(true);
    const { result } = renderHook(() => useSightingPanel('m1'));
    act(() => result.current.startAdd());
    act(() => result.current.submit(body, false));
    expect(decide).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });
});
