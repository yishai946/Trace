import {
  PolygonScanRoutes,
  ScanRoutesProposal,
  type ProposeScanRoutesBody,
  type SaveScanRoutesBody,
} from '@trace/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

const pathOf = (missionId: string, polygonId: string) => `/missions/${missionId}/polygons/${polygonId}/scan-routes`;

/** The approved scan routes of a polygon (#605); `scan-routes.saved` and `polygon.saved` keep them current. */
export function useScanRoutes(missionId: string, polygonId: string | null) {
  return useQuery({
    queryKey: missionKeys.scanRoutes(missionId, polygonId ?? ''),
    queryFn: ({ signal }) => apiRequest(pathOf(missionId, polygonId ?? ''), { schema: PolygonScanRoutes, signal }),
    enabled: !!polygonId,
  });
}

/** Ask TRACE for a split (nothing is saved), and approve one (saved and sent to the searchers). */
export function useScanRouteMutations(missionId: string, polygonId: string | null) {
  const queryClient = useQueryClient();
  const path = pathOf(missionId, polygonId ?? '');
  return {
    propose: useMutation({
      mutationFn: (body: ProposeScanRoutesBody) =>
        apiRequest(`${path}/proposal`, { method: 'POST', body, schema: ScanRoutesProposal }),
    }),
    save: useMutation({
      mutationFn: (body: SaveScanRoutesBody) => apiRequest(path, { method: 'PUT', body, schema: PolygonScanRoutes }),
      onSuccess: (saved) => queryClient.setQueryData(missionKeys.scanRoutes(missionId, saved.polygonId), saved),
    }),
  };
}
