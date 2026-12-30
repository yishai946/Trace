import {
  DeletePolygonsResponse,
  MissionPolygon,
  MissionPolygonList,
  PolygonCoverageCellsList,
  PolygonTerrainList,
  CreatePolygonBody,
  type SetPolygonStatusBody,
  type UpdatePolygonBody,
} from '@trace/schemas';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

export function usePolygons(missionId: string | undefined) {
  return useQuery({
    queryKey: missionKeys.polygons(missionId ?? ''),
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/polygons`, { schema: MissionPolygonList, signal }),
    enabled: !!missionId,
  });
}

/**
 * The steepness and main land cover of each polygon, for the assignment advice (UC-C26). It is read again when a polygon
 * is added, moved or deleted, which changes `polygons`; `enabled` is false where the advice is not shown.
 */
export function usePolygonTerrain(
  missionId: string | undefined,
  polygons: readonly Pick<MissionPolygon, 'id' | 'updatedAt'>[] | undefined,
  enabled = true,
  /** The terrain loads in the background and then the probability map is made again: a new version reads this again. */
  mapVersion?: number,
) {
  const signature = (polygons ?? []).map((p) => `${p.id}:${p.updatedAt}`).join(',');
  return useQuery({
    queryKey: missionKeys.polygonTerrain(missionId ?? '', `${signature}@${mapVersion ?? ''}`),
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/polygon-terrain`, { schema: PolygonTerrainList, signal }),
    enabled: !!missionId && !!polygons && polygons.length > 0 && enabled,
    staleTime: 60_000,
  });
}

/** The hex cells covered so far in each polygon, counted by the server; `polygon.saved` refreshes them. */
export function useCoverageCells(missionId: string | undefined) {
  return useQuery({
    queryKey: missionKeys.coverageCells(missionId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/coverage-cells`, { schema: PolygonCoverageCellsList, signal }),
    enabled: !!missionId,
  });
}

const createKey = (missionId: string) => ['polygons', 'create', missionId] as const;

/** The areas drawn and still being saved, so the map shows them at once. */
export function usePendingPolygons(missionId: string) {
  return useMutationState({
    filters: { mutationKey: createKey(missionId), status: 'pending' },
    select: (mutation) => ({
      id: `pending-${mutation.mutationId}`,
      drawn: CreatePolygonBody.safeParse(mutation.state.variables),
    }),
  }).flatMap(({ id, drawn }) => (drawn.success ? [{ id, geometry: drawn.data.geometry }] : []));
}

/** Create, update and delete polygons. Each success refreshes the mission's polygon list. */
export function usePolygonMutations(missionId: string) {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: missionKeys.polygons(missionId) });
  const base = `/missions/${missionId}/polygons`;

  const postPolygon = (body: CreatePolygonBody) => apiRequest(base, { method: 'POST', body, schema: MissionPolygon });

  return {
    create: useMutation({
      mutationKey: createKey(missionId),
      mutationFn: postPolygon,
      // The saved area goes into the list at once: waiting for the read that follows would delay its selection.
      onSuccess: (created) => {
        queryClient.setQueryData<MissionPolygon[]>(missionKeys.polygons(missionId), (list) => [
          ...(list ?? []).filter((p) => p.id !== created.id),
          created,
        ]);
        void onSuccess();
      },
    }),
    /** All of them in one request, all or none. */
    createMany: useMutation({
      mutationFn: (polygons: CreatePolygonBody[]) =>
        apiRequest(`${base}/batch`, { method: 'POST', body: { polygons }, schema: MissionPolygonList }),
      // All the new areas go into the list at once, without waiting for the read that follows.
      onSuccess: (created) => {
        queryClient.setQueryData<MissionPolygon[]>(missionKeys.polygons(missionId), (list) => [
          ...(list ?? []).filter((p) => !created.some((c) => c.id === p.id)),
          ...created,
        ]);
        return onSuccess();
      },
    }),
    update: useMutation({
      mutationFn: ({ polygonId, ...body }: UpdatePolygonBody & { polygonId: string }) =>
        apiRequest(`${base}/${polygonId}`, { method: 'PATCH', body, schema: MissionPolygon }),
      // The saved polygon replaces its row at once, so a new name shows without waiting for the refetch.
      onSuccess: (saved) => {
        queryClient.setQueryData<MissionPolygon[]>(missionKeys.polygons(missionId), (list) =>
          list?.map((p) => (p.id === saved.id ? saved : p)),
        );
        return onSuccess();
      },
    }),
    setStatus: useMutation({
      mutationFn: ({ polygonId, ...body }: SetPolygonStatusBody & { polygonId: string }) =>
        apiRequest(`${base}/${polygonId}/status`, { method: 'PUT', body, schema: MissionPolygon }),
      // Completing ends searchers' tasks, so their list refreshes too.
      onSuccess: () => {
        onSuccess();
        return queryClient.invalidateQueries({ queryKey: missionKeys.participants(missionId) });
      },
    }),
    remove: useMutation({
      mutationFn: (polygonId: string) => apiRequest(`${base}/${polygonId}`, { method: 'DELETE' }),
      onSuccess,
    }),
    /** One request for the whole group. The areas leave the list at once, and come back if the server keeps them. */
    removeMany: useMutation({
      mutationFn: (polygonIds: string[]) =>
        apiRequest(`${base}/delete`, { method: 'POST', body: { polygonIds }, schema: DeletePolygonsResponse }),
      onMutate: async (polygonIds: string[]) => {
        const queryKey = missionKeys.polygons(missionId);
        await queryClient.cancelQueries({ queryKey });
        const list = queryClient.getQueryData<MissionPolygon[]>(queryKey);
        queryClient.setQueryData(
          queryKey,
          list?.filter((p) => !polygonIds.includes(p.id)),
        );
        return { removed: list?.filter((p) => polygonIds.includes(p.id)) ?? [] };
      },
      // Offline, the reload below fails too: put them back here, beside whatever changed meanwhile.
      onError: (_error, _ids, context) =>
        queryClient.setQueryData<MissionPolygon[]>(
          missionKeys.polygons(missionId),
          (list) => list && [...list, ...(context?.removed ?? [])],
        ),
      // The server's list is the truth: it also brings back an area it kept.
      onSettled: onSuccess,
    }),
  };
}
