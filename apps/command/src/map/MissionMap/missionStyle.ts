import { buildMapStyle } from '@trace/map';
import { getWebTerrainSources } from '../provider';

type StyleInput = Parameters<typeof buildMapStyle>[0];

/** The web map's style. It leaves out the last-seen label, which is written as HTML for the point clicked. */
export function missionStyle(input: StyleInput) {
  return buildMapStyle({ ...input, lkpLabel: false, ...getWebTerrainSources(input.provider) });
}
