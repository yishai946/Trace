import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { mission } from '../../mission/fixtures';
import { draftSpot, useWorkspaceMapData } from './useWorkspaceMapData';

vi.mock('../../mission/missionQueries', () => ({
  missionKeys: { assignments: (id: string) => ['assignments', id] },
  useAssignments: () => ({ data: [] }),
  useParticipantTracks: () => [],
  useCoverageAreas: () => ({ data: [] }),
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
  route: null,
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
