import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { OwnScanRoute } from '@trace/schemas';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveStep } from '../../offline/store';
import { assigned, MISSION_ID, POLYGON_A } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { useMapArea } from './useMapArea';

const saved: OwnScanRoute = {
  route: {
    polygonId: POLYGON_A,
    stale: false,
    route: {
      participantId: assigned.id,
      route: {
        type: 'MultiLineString',
        coordinates: [
          [
            [35.1, 31.7],
            [35.1, 31.71],
          ],
        ],
      },
      walkSeconds: 600,
      lengthMeters: 1100,
      meanGradePercent: 4,
    },
  },
};

vi.mock('../../location/useOwnPosition', () => ({ useOwnPosition: () => null }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => useSession.setState({ token: 'tok', missionId: MISSION_ID, participation: assigned }));
afterEach(() => {
  vi.unstubAllGlobals();
  useSession.setState({ token: null, missionId: null, participation: null });
});

describe('useMapArea', () => {
  it('draws the saved route and warns that the map may be out of date when only the route could not be read (#696)', async () => {
    await saveStep(MISSION_ID, 'scanRoute', { json: saved });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/participation/scan-route')
          ? Promise.reject(new TypeError('Network request failed'))
          : Response.json(url.endsWith('/polygons') || url.endsWith('/reports') ? [] : {}),
      ),
    );
    const { result } = renderHook(() => useMapArea(), { wrapper });
    await waitFor(() => expect(result.current.area.data.scanRoutes).toHaveLength(1));
    await waitFor(() => expect(result.current.polygons.notUpToDate).toBe(true));
    expect(result.current.polygons.data).toEqual([]);
  });
});
