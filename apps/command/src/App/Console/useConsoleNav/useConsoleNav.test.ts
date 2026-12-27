import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useConsoleNav } from '.';

describe('useConsoleNav panels', () => {
  it('opens the control, details and join code as views of their own, one at a time', () => {
    const { result } = renderHook(() => useConsoleNav());
    for (const view of ['control', 'details', 'join'] as const) {
      act(() => result.current.setView(view));
      expect(result.current.view).toBe(view);
      expect(result.current.panel).toBe(view);
    }
    act(() => result.current.setView('timeline'));
    expect(result.current.panel).toBeNull();
  });

  it('opens the join code view for a mission just created', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openCreated('m1', null));
    expect(result.current.view).toBe('join');
    act(() => result.current.setView('searchers'));
    expect(result.current.panel).toBeNull();
  });

  it('toggles and closes a panel back to the map', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setPanelOpen('join', true));
    expect(result.current.view).toBe('join');
    act(() => result.current.setPanelOpen('details', false));
    expect(result.current.view).toBe('join');
    act(() => result.current.setPanelOpen('join', false));
    expect(result.current.view).toBe('map');
    expect(result.current.panel).toBeNull();
  });

  it('opens the control view', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('timeline'));
    act(() => result.current.openControl());
    expect(result.current.view).toBe('control');
    expect(result.current.panel).toBe('control');
  });

  it('opens a polygon selected on the map, replacing a searcher panel', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('polygons'));
    act(() => result.current.setSelectedSearcherId('s1'));
    act(() => result.current.openPolygon('p1'));
    expect(result.current.view).toBe('map');
    expect(result.current.selectedPolygonId).toBe('p1');
    expect(result.current.selectedSearcherId).toBeNull();
  });

  it('opens a polygon on the map with its boundary to edit, until the map takes the request', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('polygons'));
    act(() => result.current.openPolygonBoundary('p1'));
    expect(result.current.view).toBe('map');
    expect(result.current.selectedPolygonId).toBe('p1');
    expect(result.current.boundaryEditRequestId).toBe('p1');
    act(() => result.current.clearBoundaryEditRequest());
    expect(result.current.boundaryEditRequestId).toBeNull();
    act(() => result.current.openPolygonBoundary('p2'));
    act(() => result.current.openMission('m2'));
    expect(result.current.boundaryEditRequestId).toBeNull();
  });

  it('opens a searcher on the map, replacing a selected polygon that would hide the panel', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.setView('timeline'));
    act(() => result.current.openSearcher('s1'));
    expect(result.current.view).toBe('map');
    expect(result.current.selectedSearcherId).toBe('s1');
    expect(result.current.selectedPolygonId).toBeNull();
  });

  it('forgets the selected polygon when another mission opens', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.openMission('m2'));
    expect(result.current.selectedPolygonId).toBeNull();
  });

  it('opens the map with a request to add a sighting, and clears it once taken', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('sightings'));
    expect(result.current.addSightingRequested).toBe(false);
    act(() => result.current.openAddSighting());
    expect(result.current.view).toBe('map');
    expect(result.current.addSightingRequested).toBe(true);
    act(() => result.current.clearAddSightingRequest());
    expect(result.current.addSightingRequested).toBe(false);
  });

  it('drops a pending add-sighting request when another mission opens', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openAddSighting());
    act(() => result.current.openMission('m2'));
    expect(result.current.addSightingRequested).toBe(false);
  });

  it('clears a selected polygon and searcher when a sighting opens, so they do not hold its panel', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.openSighting('s1'));
    expect(result.current.selectedPolygonId).toBeNull();
    act(() => result.current.openSearcher('x1'));
    act(() => result.current.openSighting('s1'));
    expect(result.current.selectedSearcherId).toBeNull();
  });

  it('opens the map with a request to show one sighting, and clears it once taken or when another mission opens', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('searchers'));
    act(() => result.current.openSighting('s1'));
    expect(result.current.view).toBe('map');
    expect(result.current.sightingRequest).toEqual({ id: 's1', fromList: false });
    act(() => result.current.showOnMap('lkp'));
    expect(result.current.sightingRequest).toEqual({ id: 'lkp', fromList: true });
    act(() => result.current.clearSightingRequest());
    expect(result.current.sightingRequest).toBeNull();
    act(() => result.current.openSighting('s2'));
    act(() => result.current.openMission('m2'));
    expect(result.current.sightingRequest).toBeNull();
  });
});

describe('useConsoleNav open mission memory', () => {
  it('reopens the mission after a refresh and forgets it on the mission list', () => {
    sessionStorage.clear();
    const first = renderHook(() => useConsoleNav('u1'));
    act(() => first.result.current.openMission('m1'));
    first.unmount();
    const second = renderHook(() => useConsoleNav('u1'));
    expect(second.result.current.openId).toBe('m1');
    act(() => second.result.current.openMission(null));
    expect(renderHook(() => useConsoleNav('u1')).result.current.openId).toBeNull();
  });
});
