import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useConsoleNav } from '.';

/** The console with a mission open: its views and selections are part of the mission's address. */
function renderNav() {
  const rendered = renderHook(() => useConsoleNav());
  act(() => rendered.result.current.openMission('m1'));
  return rendered;
}

describe('useConsoleNav panels', () => {
  it('opens the control, details and join code as views of their own, one at a time', () => {
    const { result } = renderNav();
    for (const view of ['control', 'details', 'join'] as const) {
      act(() => result.current.setView(view));
      expect(result.current.view).toBe(view);
      expect(result.current.panel).toBe(view);
    }
    act(() => result.current.setView('timeline'));
    expect(result.current.panel).toBeNull();
  });

  it('toggles and closes a panel back to the map', async () => {
    const { result } = renderNav();
    act(() => result.current.setPanelOpen('join', true));
    expect(result.current.view).toBe('join');
    act(() => result.current.setPanelOpen('details', false));
    expect(result.current.view).toBe('join');
    act(() => result.current.setPanelOpen('join', false));
    await waitFor(() => expect(result.current.view).toBe('map'));
    expect(result.current.panel).toBeNull();
  });

  it('opens the control view', () => {
    const { result } = renderNav();
    act(() => result.current.setView('timeline'));
    act(() => result.current.openControl());
    expect(result.current.view).toBe('control');
    expect(result.current.panel).toBe('control');
  });

  it('opens a polygon selected on the map, replacing a searcher panel', () => {
    const { result } = renderNav();
    act(() => result.current.setView('polygons'));
    act(() => result.current.setSelectedSearcherId('s1'));
    act(() => result.current.openPolygon('p1'));
    expect(result.current.view).toBe('map');
    expect(result.current.selectedPolygonId).toBe('p1');
    expect(result.current.selectedSearcherId).toBeNull();
  });

  it('opens a polygon on the map with its boundary to edit, until the map takes the request', () => {
    const { result } = renderNav();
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
    const { result } = renderNav();
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.setView('timeline'));
    act(() => result.current.openSearcher('s1'));
    expect(result.current.view).toBe('map');
    expect(result.current.selectedSearcherId).toBe('s1');
    expect(result.current.selectedPolygonId).toBeNull();
  });

  it('forgets the selected polygon when another mission opens', () => {
    const { result } = renderNav();
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.openMission('m2'));
    expect(result.current.selectedPolygonId).toBeNull();
  });

  it('opens the map with a request to add a sighting, and clears it once taken', () => {
    const { result } = renderNav();
    act(() => result.current.setView('sightings'));
    expect(result.current.addSightingRequested).toBe(false);
    act(() => result.current.openAddSighting());
    expect(result.current.view).toBe('map');
    expect(result.current.addSightingRequested).toBe(true);
    act(() => result.current.clearAddSightingRequest());
    expect(result.current.addSightingRequested).toBe(false);
  });

  it('drops a pending add-sighting request when another mission opens', () => {
    const { result } = renderNav();
    act(() => result.current.openAddSighting());
    act(() => result.current.openMission('m2'));
    expect(result.current.addSightingRequested).toBe(false);
  });

  it('clears a selected polygon and searcher when a sighting opens, so they do not hold its panel', () => {
    const { result } = renderNav();
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.openSighting('s1'));
    expect(result.current.selectedPolygonId).toBeNull();
    act(() => result.current.openSearcher('x1'));
    act(() => result.current.openSighting('s1'));
    expect(result.current.selectedSearcherId).toBeNull();
  });

  it('opens the map with a request to show one sighting, and clears it once taken or when another mission opens', () => {
    const { result } = renderNav();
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

describe('useConsoleNav address', () => {
  it('keeps the mission, the view and the selection over a refresh', () => {
    const first = renderNav();
    act(() => first.result.current.openReport('r1'));
    expect(window.location.pathname).toBe('/missions/m1/reports');
    expect(window.location.search).toBe('?report=r1');
    first.unmount();
    const second = renderHook(() => useConsoleNav());
    expect(second.result.current.openId).toBe('m1');
    expect(second.result.current.view).toBe('reports');
    expect(second.result.current.selectedReportId).toBe('r1');
  });

  it('adds a history entry per view and none for a selection, so back returns to the view before', async () => {
    const { result } = renderNav();
    act(() => result.current.setView('reports'));
    const entries = window.history.length;
    act(() => result.current.setSelectedReportId('r1'));
    act(() => result.current.setSelectedReportId('r2'));
    expect(window.history.length).toBe(entries);
    act(() => result.current.setView('timeline'));
    expect(window.history.length).toBe(entries + 1);
    act(() => window.history.back());
    await waitFor(() => expect(result.current.view).toBe('reports'));
    expect(result.current.selectedReportId).toBe('r2');
  });

  it('returns to the mission list from a mission with back', async () => {
    const { result } = renderNav();
    act(() => window.history.back());
    await waitFor(() => expect(result.current.openId).toBeNull());
  });
});
