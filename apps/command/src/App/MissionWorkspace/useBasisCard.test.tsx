import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { probabilityInfoOf } from '../../map/probability';
import { useBasisCard } from './useBasisCard';

interface Slot {
  noMap?: boolean;
  polygonId: string | null;
  lkp: boolean;
  editing?: boolean;
}

const ring = { type: 'Polygon' as const, coordinates: [] };
const edit = { polygonId: 'polygon-1', original: ring, draft: ring, serverOutside: null };

const open = (first: Slot) => {
  const calls = { selectPolygon: vi.fn(), closeSighting: vi.fn(), startSplit: vi.fn() };
  const noMap = probabilityInfoOf(undefined, undefined, true);
  const hook = renderHook(
    ({ polygonId, lkp, editing, noMap: gone }: Slot) =>
      useBasisCard({
        polygon: { selectedId: polygonId, edit: editing ? edit : null },
        searcherId: null,
        sighting: { open: lkp, close: calls.closeSighting },
        proposals: {
          recommended: { open: false },
          smartSplit: { open: false },
          division: { choosing: false, start: calls.startSplit },
        } as never,
        slot: { selectPolygon: calls.selectPolygon },
        info: { ...noMap, hasMap: !gone },
      }),
    { initialProps: first },
  );
  act(() => hook.result.current.show?.());
  return { ...hook, calls };
};

describe('useBasisCard', () => {
  it('closes what holds the slot as it opens, and stays open once that has gone', () => {
    const { result, rerender, calls } = open({ polygonId: 'polygon-1', lkp: false });
    expect(calls.selectPolygon).toHaveBeenCalledWith(null);
    expect(calls.closeSighting).toHaveBeenCalledOnce();
    rerender({ polygonId: null, lkp: false });
    expect(result.current.card).toBeTruthy();
  });

  it('closes when another panel opens in the slot', () => {
    const { result, rerender } = open({ polygonId: null, lkp: false });
    rerender({ polygonId: null, lkp: true });
    expect(result.current.card).toBeFalsy();
  });

  it('closes when another polygon is selected over the one still being put away', () => {
    const { result, rerender } = open({ polygonId: 'polygon-1', lkp: false });
    rerender({ polygonId: 'polygon-2', lkp: false });
    expect(result.current.card).toBeFalsy();
  });

  it('gives way to a boundary being edited, and is not offered during it', () => {
    const { result, rerender } = open({ polygonId: null, lkp: false });
    rerender({ polygonId: null, lkp: false, editing: true });
    expect(result.current.card).toBeFalsy();
    expect(result.current.show).toBeUndefined();
  });

  it('does not come back by itself with a map that was gone', () => {
    const { result, rerender } = open({ polygonId: null, lkp: false });
    rerender({ polygonId: null, lkp: false, noMap: true });
    rerender({ polygonId: null, lkp: false });
    expect(result.current.card).toBeFalsy();
  });

  it('gives way to a split asked for from the map', () => {
    const { result, calls } = open({ polygonId: null, lkp: false });
    act(() => result.current.division.start());
    expect(result.current.card).toBeFalsy();
    expect(calls.startSplit).toHaveBeenCalledOnce();
  });
});
