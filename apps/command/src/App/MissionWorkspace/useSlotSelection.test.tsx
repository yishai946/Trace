import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lkps, mission, sightingA } from '../../mission/fixtures';
import { useSlotSelection } from './useSlotSelection';

const sighting = { show: vi.fn(), hide: vi.fn(), pin: vi.fn(), startAdd: vi.fn(), cancelAdd: vi.fn(), adding: null };
const polygon = { select: vi.fn() };
const onPlaceFound = vi.fn();
const withLkp = { ...mission, lkp: lkps[0]! };

function slot(sightings: (typeof sightingA)[] | undefined = [sightingA]) {
  return renderHook(
    (props: { sightings: (typeof sightingA)[] | undefined }) =>
      useSlotSelection({
        polygon,
        sighting,
        onOpenReport: vi.fn(),
        onSelectSearcher: vi.fn(),
        mission: withLkp,
        onPlaceFound,
        ...props,
      }),
    { initialProps: { sightings } },
  );
}

const onPhone = () =>
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const at = (point: { coordinates: [number, number] }) => ({ center: point.coordinates });

describe('useSlotSelection', () => {
  it('shows a point from the list: the panel marks it and the map moves to it', () => {
    slot().result.current.showPoint(sightingA.id);
    expect(sighting.show).toHaveBeenCalledWith(sightingA.id);
    expect(onPlaceFound).toHaveBeenCalledWith(at(sightingA.position));
    slot().result.current.showPoint('lkp');
    expect(onPlaceFound).toHaveBeenLastCalledWith(at(withLkp.lkp.position));
  });

  it('on a phone rings a list pick without the panel, but opens it for a notification', () => {
    onPhone();
    const { result } = slot();
    result.current.reveal({ id: sightingA.id, fromList: true });
    expect(sighting.pin).toHaveBeenCalledWith(sightingA.id);
    expect(sighting.show).not.toHaveBeenCalled();
    result.current.reveal({ id: sightingA.id, fromList: false });
    expect(sighting.show).toHaveBeenCalledWith(sightingA.id);
  });

  it('moves the map once a sighting asked for early has loaded, and only once', () => {
    const { result, rerender } = slot([]);
    result.current.reveal({ id: sightingA.id, fromList: false });
    expect(onPlaceFound).not.toHaveBeenCalled();
    rerender({ sightings: [sightingA] });
    rerender({ sightings: [sightingA] });
    expect(onPlaceFound).toHaveBeenCalledTimes(1);
  });
});
