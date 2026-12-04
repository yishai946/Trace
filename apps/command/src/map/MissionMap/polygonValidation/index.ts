import type { GeoJSONStoreFeatures } from 'terra-draw';
import { ValidateNotSelfIntersecting } from 'terra-draw';

/**
 * Terra Draw's check for a polygon being drawn: a point that makes the outline cross itself is refused, and
 * `onBlocked` tells the commander why (the click would otherwise do nothing). Moving the pointer is not checked.
 */
export function validatePolygon(onBlocked: () => void) {
  return (feature: GeoJSONStoreFeatures, { updateType }: { updateType: string }) => {
    if (updateType !== 'finish' && updateType !== 'commit') return { valid: true };
    const result = ValidateNotSelfIntersecting(feature);
    if (!result.valid) onBlocked();
    return result;
  };
}
