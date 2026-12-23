import type { ScanRoute } from '@trace/schemas';

/** One route's length, walking time and mean grade, as the row under its searcher shows them. */
export function routeFacts(route: Pick<ScanRoute, 'lengthMeters' | 'walkSeconds' | 'meanGradePercent'>): string {
  const km = (route.lengthMeters / 1000).toFixed(1);
  const minutes = Math.round(route.walkSeconds / 60);
  return `${km} ק״מ · ${minutes} דק׳ הליכה · שיפוע ${Math.round(route.meanGradePercent)}%`;
}
