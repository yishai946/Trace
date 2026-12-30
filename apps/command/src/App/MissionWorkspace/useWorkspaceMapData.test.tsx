import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { mission } from '../../mission/fixtures';
import { draftSpot, useWorkspaceMapData } from './useWorkspaceMapData';

const cells = vi.hoisted(() => ({ query: { data: [] as unknown[] | undefined, isError: false, refetch: vi.fn() } }));
const probability = vi.hoisted(() => ({
  query: { data: undefined as unknown, isFetchedAfterMount: false },
}));
vi.mock('../../mission/missionQueries', () => ({
  useCoverageCells: () => cells.query,
  useProbability: () => probability.query,
  useProbabilityBasis: () => ({ data: undefined }),
  useRecalculation: () => ({ run: vi.fn(), running: false, said: null }),
}));

const input = {
  mission,
  polygons: [],
  participants: [],
  sightings: [],
  lkps: [],
  reports: [],
  sos: [],
  selectedPolygonId: null,
  editingPolygonId: null,
  focusSearcherId: null,
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useWorkspaceMapData draft marker', () => {
  it('draws a spot chosen for a new sighting as "תצפית חדשה"', () => {
    const { result } = renderHook(
      () => useWorkspaceMapData({ ...input, draft: { position: [35, 31], kind: 'sighting' } }),
      {
        wrapper,
      },
    );
    expect(result.current.data.sightings).toEqual([{ id: 'draft', position: [35, 31], label: 'תצפית חדשה' }]);
  });

  it('draws the place where the missing person was found as that place, not as a new sighting', () => {
    const { result } = renderHook(
      () => useWorkspaceMapData({ ...input, draft: { position: [35, 31], kind: 'located' } }),
      {
        wrapper,
      },
    );
    expect(result.current.data.sightings.map((s) => s.label)).not.toContain('תצפית חדשה');
    expect(result.current.data.sightings).toEqual([{ id: 'draft', position: [35, 31], label: 'מקום האיתור' }]);
  });

  it('keeps the place of the find on the map of a mission that ended with "located"', () => {
    const ended = {
      ...mission,
      status: 'ended_located' as const,
      located: {
        position: { type: 'Point' as const, coordinates: [35.1, 31.7] as [number, number] },
        locatedAt: '2026-11-08T11:34:00Z',
        note: null,
        endedAt: '2026-11-08T11:52:00Z',
      },
    };
    const { result } = renderHook(() => useWorkspaceMapData({ ...input, mission: ended, draft: null }), { wrapper });
    expect(result.current.data.sightings).toEqual([{ id: 'draft', position: [35.1, 31.7], label: 'מקום האיתור' }]);
  });

  it('draws nothing without a draft', () => {
    const { result } = renderHook(() => useWorkspaceMapData({ ...input, draft: null }), { wrapper });
    expect(result.current.data.sightings).toEqual([]);
  });
});

describe('draftSpot', () => {
  it('prefers the new sighting over the located place, and is null without either', () => {
    expect(draftSpot([1, 2], [3, 4])).toEqual({ position: [1, 2], kind: 'sighting' });
    expect(draftSpot(null, [3, 4])).toEqual({ position: [3, 4], kind: 'located' });
    expect(draftSpot(null, null)).toBeNull();
  });
});

describe('useWorkspaceMapData coverage failure', () => {
  const run = () => renderHook(() => useWorkspaceMapData({ ...input, draft: null }), { wrapper }).result.current;

  it('reports a failed first load and retries it', () => {
    cells.query = { data: undefined, isError: true, refetch: vi.fn() };
    const { coverageFailed } = run();
    coverageFailed?.onRetry();
    expect(cells.query.refetch).toHaveBeenCalledOnce();
    expect(coverageFailed).not.toBeNull();
  });

  it('stays quiet when the cells loaded, or an earlier answer is still shown', () => {
    cells.query = { data: [], isError: false, refetch: vi.fn() };
    expect(run().coverageFailed).toBeNull();
    cells.query = { data: [], isError: true, refetch: vi.fn() };
    expect(run().coverageFailed).toBeNull();
  });
});

describe('useWorkspaceMapData on coming back to the map', () => {
  const answer = (version: number, status: 'ready' | 'pending') => ({
    status,
    missing: [],
    terrain: 'ready',
    map: {
      version,
      createdAt: '2026-12-30T10:00:00Z',
      updatedAt: '2026-12-30T10:00:00Z',
      origin: [35, 31],
      cellSizeMeters: 30,
      radius95Meters: 1000,
      rangeRadiusMeters: 1200,
      rowProbability: 0.03,
      terrain: 'ready',
      cells: [],
      containment: [],
    },
  });

  it('draws the kept map with no sign of a calculation until the server says one is running now', () => {
    probability.query = { data: answer(1, 'pending'), isFetchedAfterMount: false };
    const { result, rerender } = renderHook(() => useWorkspaceMapData({ ...input, draft: null }), { wrapper });
    expect(result.current.probabilityInfo).toMatchObject({ hasMap: true, updating: false, version: null });
    probability.query = { data: answer(1, 'pending'), isFetchedAfterMount: true };
    rerender();
    expect(result.current.probabilityInfo).toMatchObject({ updating: true, version: 1 });
    probability.query = { data: undefined, isFetchedAfterMount: false };
  });
});
