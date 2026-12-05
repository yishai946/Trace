import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiRequestError, apiRequest } from '../../api';
import { missionKeys } from '../missionQueries';
import { readLegacyIds, removeLegacyIds } from './legacyIds';

/**
 * Once per visit, moves what this browser kept before the server did to the server (#444), so nothing the commander
 * already saw or acknowledged comes back as new. A mission that is not theirs (404) or a record the server refuses (400) is dropped; any other failure
 * keeps the record for the next visit.
 */
export function useImportLegacySeen(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const moved = readLegacyIds().map(async ({ storageKey, missionId, kind, batches }) => {
      try {
        for (const ids of batches) {
          await apiRequest(`/missions/${missionId}/seen`, { method: 'POST', body: { kind, ids } });
        }
        removeLegacyIds(storageKey);
      } catch (error) {
        if (error instanceof ApiRequestError && (error.status === 404 || error.status === 400))
          removeLegacyIds(storageKey);
      }
    });
    void Promise.all(moved).then(() => {
      if (moved.length === 0) return;
      void queryClient.invalidateQueries({ queryKey: missionKeys.sosAcks });
      void queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] === 'missions' && q.queryKey[2] === 'seen',
      });
    });
  }, [queryClient]);
}
