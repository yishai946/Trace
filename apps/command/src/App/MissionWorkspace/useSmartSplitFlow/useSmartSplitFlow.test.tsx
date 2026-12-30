import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { usePolygons } from '../../../mission/missionQueries';
import { useSmartSplitFlow } from '.';
import { readWave } from '../../../mission/waveRecord';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../../api', () => ({ apiRequest: request }));

const area = (priority: number) => ({ priority, polygon: { type: 'Polygon', coordinates: [] } });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useSmartSplitFlow', () => {
  it('saves all the areas in one request and reads the polygon list once', async () => {
    const calls: string[] = [];
    request.mockImplementation((path: string, options?: { method?: string }) => {
      calls.push(`${options?.method ?? 'GET'} ${path}`);
      if (path.endsWith('/area-split')) return Promise.resolve({ status: 'ready', areas: [area(1), area(2), area(3)] });
      if (path.endsWith('/batch')) return Promise.resolve([{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }]);
      return Promise.resolve(path.endsWith('/polygons') && !options?.method ? [] : null);
    });
    const { result } = renderHook(
      () => ({ flow: useSmartSplitFlow('m1', { closeOthers: () => undefined }), polygons: usePolygons('m1') }),
      { wrapper },
    );
    act(() => result.current.flow.start());
    await waitFor(() => expect(result.current.flow.kept).toHaveLength(3));
    calls.length = 0;
    await act(() => result.current.flow.save());
    expect(calls).toEqual(['POST /missions/m1/polygons/batch', 'GET /missions/m1/polygons']);
    // The next wave is offered for these areas.
    expect(readWave('m1')?.ids).toEqual(['p1', 'p2', 'p3']);
  });

  it('takes back what it saved in one request', async () => {
    const calls: string[] = [];
    let saved = 0;
    request.mockImplementation((path: string, options?: { method?: string; body?: { polygonIds?: string[] } }) => {
      calls.push(`${options?.method ?? 'GET'} ${path}`);
      if (path.endsWith('/area-split')) return Promise.resolve({ status: 'ready', areas: [area(1), area(2)] });
      if (path.endsWith('/delete'))
        return Promise.resolve({ deletedIds: options?.body?.polygonIds ?? [], keptIds: [] });
      if (path.endsWith('/batch')) return Promise.resolve([{ id: `p${++saved}` }, { id: `p${++saved}` }]);
      return Promise.resolve([]);
    });
    const { result } = renderHook(() => useSmartSplitFlow('m1', { closeOthers: () => undefined }), { wrapper });
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(2));
    await act(() => result.current.save());
    expect(result.current.saved).toBe(2);
    await act(() => result.current.undo());
    expect(calls.filter((call) => call === 'POST /missions/m1/polygons/delete')).toHaveLength(1);
    expect(result.current.open).toBe(false);
  });

  it('does not calculate the split again on coming back to the tab', async () => {
    request.mockReset();
    request.mockImplementation((path: string) =>
      Promise.resolve(path.endsWith('/area-split') ? { status: 'ready', areas: [area(1)] } : []),
    );
    const { result } = renderHook(() => useSmartSplitFlow('m1', { closeOthers: () => undefined }), { wrapper });
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(1));
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    expect(result.current.loading).toBe(false);
    expect(request.mock.calls.filter(([path]) => String(path).endsWith('/area-split'))).toHaveLength(1);
    focusManager.setFocused(undefined);
  });
});
