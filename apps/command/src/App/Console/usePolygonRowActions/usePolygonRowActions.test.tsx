import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mission, polygonA } from '../../../mission/fixtures';
import { usePolygonRowActions } from '.';

interface Call {
  url: string;
  method: string;
  body: unknown;
}

function setup({ live = mission, operational = true, status = 200, reply = polygonA as object } = {}) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      calls.push({
        url: String(url),
        method: init.method ?? 'GET',
        body: init.body ? JSON.parse(String(init.body)) : null,
      });
      const body = status === 200 ? reply : { error: { code: 'POLYGON_HAS_SEARCHERS', message: 'x' } };
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    }),
  );
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const onEditBoundary = vi.fn();
  const hook = renderHook(
    ({ m, online }: { m: Mission; online: boolean }) => usePolygonRowActions(m, online, onEditBoundary),
    { wrapper, initialProps: { m: live, online: operational } },
  );
  return { calls, onEditBoundary, ...hook };
}

afterEach(() => vi.unstubAllGlobals());

describe('usePolygonRowActions', () => {
  it('marks a polygon completed through the status endpoint', async () => {
    const { result, calls } = setup();
    act(() => result.current.actions?.onSetStatus(polygonA, 'completed', true));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({
      url: expect.stringContaining(`/missions/${mission.id}/polygons/${polygonA.id}/status`),
      method: 'PUT',
      body: { status: 'completed', confirmActiveSearchers: true, restartSearchers: false },
    });
  });

  it('deletes a polygon', async () => {
    const { result, calls } = setup();
    act(() => result.current.actions?.onDelete(polygonA));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ url: expect.stringContaining(`/polygons/${polygonA.id}`), method: 'DELETE' });
  });

  it('deletes several polygons in one request, and says how many stayed', async () => {
    const { result, calls } = setup({ reply: { deletedIds: [], keptIds: [polygonA.id] } });
    act(() => result.current.actions?.onDeleteMany([polygonA.id]));
    await waitFor(() => expect(result.current.error).toBe('אזור אחד לא נמחק, כי יש בו מחפשים פעילים.'));
    expect(calls[0]).toMatchObject({
      url: expect.stringContaining('/polygons/delete'),
      method: 'POST',
      body: { polygonIds: [polygonA.id] },
    });
  });

  it('hands the boundary edit to the map', () => {
    const { result, onEditBoundary } = setup();
    result.current.actions?.onEditBoundary(polygonA);
    expect(onEditBoundary).toHaveBeenCalledWith(polygonA);
  });

  it('says why a change failed', async () => {
    const { result } = setup({ status: 409 });
    act(() => result.current.actions?.onDelete(polygonA));
    await waitFor(() => expect(result.current.error).not.toBeNull());
  });

  it('turns the actions off offline, and offers none once the mission ended', () => {
    const { result, rerender } = setup({ operational: false });
    expect(result.current.actions?.disabled).toBe(true);
    rerender({ m: { ...mission, status: 'ended_located' }, online: true });
    expect(result.current.actions).toBeUndefined();
  });
});
