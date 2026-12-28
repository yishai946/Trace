import type { AreaSplitResponse } from '@trace/schemas';
import type { AreaDescriber } from './areaSplit.describe';

/** The proposal with a name and reason on each area the describer could word; the numbers are what it is told. */
export async function withWording(proposal: AreaSplitResponse, describer: AreaDescriber): Promise<AreaSplitResponse> {
  const facts = proposal.areas.map(
    ({ priority, squareKm, poa, minutes, bearingDegrees, distanceMeters, steepShare, unmappedShare }) => ({
      priority,
      squareKm,
      poa,
      minutes,
      bearingDegrees,
      distanceMeters,
      steepShare,
      unmappedShare,
    }),
  );
  const wording = new Map((await describer(facts)).map((item) => [item.priority, item]));
  return {
    ...proposal,
    areas: proposal.areas.map((area) => {
      const words = wording.get(area.priority);
      return words ? { ...area, title: words.title, reason: words.reason } : area;
    }),
  };
}
