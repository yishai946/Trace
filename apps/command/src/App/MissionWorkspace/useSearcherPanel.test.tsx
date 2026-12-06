import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { HEX_AREA_SQUARE_METERS } from '@trace/geo';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mission, participants, polygonA } from '../../mission/fixtures';
import { useSearcherPanel } from './useSearcherPanel';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const finished = participants.map((p) => ({ ...p, status: 'ended' as const }));
const searcherId = finished[0]?.id ?? '';

afterEach(() => vi.unstubAllGlobals());

describe('useSearcherPanel', () => {
  it('does not show a searcher who ended while the mission is live', () => {
    vi.stubGlobal('fetch', vi.fn());
    const { result } = renderHook(
      () => useSearcherPanel({ missionId: mission.id, searcherId, participants: finished, polygons: [polygonA] }),
      { wrapper },
    );
    expect(result.current.searcher).toBeNull();
  });

  it('shows the area they covered once the mission ended (UC-C20), counted from their own cells', async () => {
    const other = '00000000-0000-4000-8000-0000000000ff';
    const coverage = [
      {
        polygonId: polygonA.id,
        origin: [35.1, 31.7],
        cells: [
          { q: 0, r: 0, visitors: 2, participantIds: [searcherId, other] },
          { q: 1, r: 0, visitors: 1, participantIds: [searcherId] },
          { q: 2, r: 0, visitors: 1, participantIds: [other] },
        ],
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json(coverage))),
    );
    const { result } = renderHook(
      () =>
        useSearcherPanel({
          missionId: mission.id,
          searcherId,
          participants: finished,
          polygons: [polygonA],
          missionEnded: true,
        }),
      { wrapper },
    );
    expect(result.current.searcher?.id).toBe(searcherId);
    await waitFor(() => expect(result.current.coveredSquareMeters).toBeCloseTo(2 * HEX_AREA_SQUARE_METERS));
  });
});
