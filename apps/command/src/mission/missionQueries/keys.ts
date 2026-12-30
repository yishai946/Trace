import type { QueryClient } from '@tanstack/react-query';
import { missionDataKeys } from '@trace/mission-cache';
import { ApiRequestError } from '../../api';

export const missionKeys = {
  all: ['missions'] as const,
  /** The searcher count and Coverage beside each mission of the list. */
  overview: ['missions', 'overview'] as const,
  /** The active SOS of all the commander's missions. */
  activeSos: ['sos', 'active'] as const,
  /** The acknowledged SOS of all the commander's missions. */
  sosAcks: ['sos', 'acks'] as const,
  ...missionDataKeys,
  seen: (missionId: string) => ['missions', missionId, 'seen'] as const,
  participants: (missionId: string) => ['missions', missionId, 'participants'] as const,
  sightings: (missionId: string) => ['missions', missionId, 'sightings'] as const,
  lkps: (missionId: string) => ['missions', missionId, 'lkps'] as const,
  coverageCells: (missionId: string) => ['missions', missionId, 'coverage-cells'] as const,
  polygonTerrain: (missionId: string, polygons: string) =>
    ['missions', missionId, 'polygon-terrain', polygons] as const,
  probability: (missionId: string) => ['missions', missionId, 'probability'] as const,
  probabilityBasis: (missionId: string) => ['missions', missionId, 'probability', 'basis'] as const,
  assignments: (missionId: string) => ['missions', missionId, 'assignments'] as const,
  timeline: (missionId: string) => ['missions', missionId, 'timeline'] as const,
  moves: (missionId: string) => ['missions', missionId, 'moves'] as const,
  scanRoutes: (missionId: string, polygonId: string) => ['missions', missionId, 'scan-routes', polygonId] as const,
};

/** The mission ended meanwhile: reload the missions, so the screen turns read-only. */
export const reloadIfMissionEnded = (queryClient: QueryClient) => (error: Error) =>
  error instanceof ApiRequestError && error.code === 'MISSION_ENDED'
    ? queryClient.invalidateQueries({ queryKey: missionKeys.all })
    : undefined;
