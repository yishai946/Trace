import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { useMemo } from 'react';
import type { ProbabilityInfo } from '../../map/probability';
import { useRecalculation } from '../../mission/missionQueries';

/**
 * Adds to what the server said of the probability map the calculations running from this screen: the smart split's, and
 * one asked for by hand, with the way to ask for it.
 */
export function useCalculationInfo(
  info: ProbabilityInfo,
  { id, status }: Mission,
  online: boolean,
  splitCalculating: boolean,
): ProbabilityInfo {
  const { run, running, said } = useRecalculation(id);
  // An ended mission keeps its last map (decision 53).
  const available = info.hasMap && online && !isMissionEnded(status);
  return useMemo(
    () => ({
      ...info,
      // The split's calculation is not the map's: it never counts toward "the map is not up to date".
      splitting: splitCalculating,
      updating: info.updating || running,
      recalculating: running || info.updating,
      onRecalculate: available ? run : undefined,
      notices: said ? [...info.notices, { kind: 'info', text: said }] : info.notices,
    }),
    [info, splitCalculating, running, said, available, run],
  );
}
