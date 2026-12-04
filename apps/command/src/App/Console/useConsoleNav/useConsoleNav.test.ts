import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useConsoleNav } from '.';

describe('useConsoleNav panels', () => {
  it('closes the join code, rally point and control panels when leaving the map', () => {
    for (const panel of ['join', 'rally', 'control'] as const) {
      const { result } = renderHook(() => useConsoleNav());
      act(() => result.current.setPanelOpen(panel, true));
      act(() => result.current.setView('timeline'));
      expect(result.current.view).toBe('timeline');
      expect(result.current.panel).toBeNull();
    }
  });

  it('closes the join code panel created with the mission when a page is opened', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openCreated('m1', null));
    expect(result.current.panel).toBe('join');
    act(() => result.current.setView('searchers'));
    expect(result.current.panel).toBeNull();
  });

  it('keeps a panel while the map stays open', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setPanelOpen('join', true));
    act(() => result.current.setView('map'));
    expect(result.current.panel).toBe('join');
  });

  it('opens the control panel over the map', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('timeline'));
    act(() => result.current.openControl());
    expect(result.current.view).toBe('map');
    expect(result.current.panel).toBe('control');
  });

  it('shows the map when a map panel is opened from the app bar while a page is open', () => {
    for (const panel of ['join', 'rally', 'control'] as const) {
      const { result } = renderHook(() => useConsoleNav());
      act(() => result.current.setView('timeline'));
      act(() => result.current.togglePanel(panel));
      expect(result.current.view).toBe('map');
      expect(result.current.panel).toBe(panel);
    }
  });

  it('keeps the page open when the details panel is toggled, and when a panel is closed', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.setView('timeline'));
    act(() => result.current.togglePanel('details'));
    expect(result.current.view).toBe('timeline');
    expect(result.current.panel).toBe('details');
    act(() => result.current.togglePanel('details'));
    expect(result.current.view).toBe('timeline');
    expect(result.current.panel).toBeNull();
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

  it('forgets the selected polygon when another mission opens', () => {
    const { result } = renderHook(() => useConsoleNav());
    act(() => result.current.openPolygon('p1'));
    act(() => result.current.openMission('m2'));
    expect(result.current.selectedPolygonId).toBeNull();
  });
});
