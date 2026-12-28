import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSmartSplit } from '.';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../api', () => ({ apiRequest: request }));

const area = (priority: number) => ({
  priority,
  polygon: { type: 'Polygon', coordinates: [] },
  squareKm: 1,
  poa: 0.1,
  minutes: 60,
  bearingDegrees: 0,
  distanceMeters: 100,
  steepShare: 0,
  oversized: false,
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useSmartSplit', () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({
      status: 'ready',
      areas: [area(1), area(2), area(3)],
      leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 },
    });
  });

  it('asks for the default level and time when it opens, and again when a choice changes', async () => {
    const { result } = renderHook(() => useSmartSplit('m1'), { wrapper });
    expect(request).not.toHaveBeenCalled();
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(3));
    expect(request.mock.calls[0]?.[1]).toMatchObject({ body: { level: 0.75, maxMinutes: 180 } });
    act(() => result.current.change({ hours: 2, teams: 3 }));
    await waitFor(() => expect(request.mock.calls[1]?.[1]).toMatchObject({ body: { maxMinutes: 120, teams: 3 } }));
  });

  it('keeps every area removed in a row, even in one go', async () => {
    const { result } = renderHook(() => useSmartSplit('m1'), { wrapper });
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(3));
    act(() => {
      result.current.remove(1);
      result.current.remove(3);
    });
    expect(result.current.kept.map((a) => a.priority)).toEqual([2]);
  });
});
