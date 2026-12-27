import { counterpartGround, inTransitionZone, selectDistanceTable } from '@trace/domain';
import type { LngLat } from '@trace/geo';

type Picked = NonNullable<ReturnType<typeof selectDistanceTable>>;

/**
 * The second map of the transition zone (UC-C24, #884): the table of the other climate with the same relief, when the
 * last known point is in the zone. Null outside it, for urban ground or no ground, and when the book's two tables are in
 * fact one (a ground the book has no table for is replaced, and a replacement would add nothing to the envelope).
 */
export function transitionAlternate(
  origin: LngLat,
  categoryId: string,
  terrainType: string | null,
  own: Picked,
): Picked | null {
  if (own.selection !== 'exact' || !inTransitionZone(origin)) return null;
  const other = counterpartGround(terrainType);
  if (!other) return null;
  const picked = selectDistanceTable(categoryId, other);
  if (!picked || picked.selection !== 'exact' || picked.table === own.table) return null;
  return picked;
}
