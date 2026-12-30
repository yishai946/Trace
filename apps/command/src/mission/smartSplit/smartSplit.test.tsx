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
  unmappedShare: 0,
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

  it('asks the server for a proposal when it opens, with nothing to choose', async () => {
    const { result } = renderHook(() => useSmartSplit('m1'), { wrapper });
    expect(request).not.toHaveBeenCalled();
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(3));
    expect(request.mock.calls[0]?.[1]).toMatchObject({ body: { level: 0.75 } });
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

  it('joins two neighbouring areas into one, and refuses two that do not touch', async () => {
    const square = (west: number) => ({
      type: 'Polygon' as const,
      coordinates: [
        [
          [west, 31],
          [west + 0.01, 31],
          [west + 0.01, 31.01],
          [west, 31.01],
          [west, 31],
        ],
      ],
    });
    request.mockResolvedValue({
      status: 'ready',
      areas: [
        { ...area(1), polygon: square(35) },
        { ...area(2), polygon: square(35.01), unmappedShare: 0.5 },
        { ...area(3), polygon: square(35.5) },
      ],
      leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 },
    });
    const { result } = renderHook(() => useSmartSplit('m1'), { wrapper });
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(3));
    let joined = false;
    act(() => {
      joined = result.current.merge([1, 3]);
    });
    expect(joined).toBe(false);
    act(() => {
      joined = result.current.merge([1, 2]);
    });
    expect(joined).toBe(true);
    expect(result.current.kept.map((a) => a.priority)).toEqual([1, 3]);
    expect(result.current.kept[0]?.squareKm).toBe(2);
    expect(result.current.kept[0]?.unmappedShare).toBe(0.25);
  });

  it('shows the first area, and the next one once the shown one is removed', async () => {
    const square = (west: number) => ({
      type: 'Polygon' as const,
      coordinates: [
        [
          [west, 31],
          [west + 0.01, 31],
          [west + 0.01, 31.01],
          [west, 31.01],
          [west, 31],
        ],
      ],
    });
    request.mockResolvedValue({
      status: 'ready',
      areas: [
        { ...area(1), polygon: square(35) },
        { ...area(2), polygon: square(35.01), unmappedShare: 0.5 },
        { ...area(3), polygon: square(35.5) },
      ],
      leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 },
    });
    const { result } = renderHook(() => useSmartSplit('m1'), { wrapper });
    act(() => result.current.start());
    await waitFor(() => expect(result.current.kept).toHaveLength(3));
    expect(result.current.shown).toBe(1);
    act(() => result.current.show(2));
    act(() => result.current.remove(2));
    expect(result.current.shown).toBe(3);
  });
});
