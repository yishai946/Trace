import type { Participant } from '@trace/schemas';

/** Most rows a list of searchers draws at once: hundreds are narrowed down with the search, not scrolled. */
export const LIST_LIMIT = 50;

/** A searcher matches by name or by their two-digit number. */
export function matchesSearcher(p: Participant, query: string): boolean {
  const q = query.trim();
  return q === '' || p.name.includes(q) || String(p.callsign).padStart(2, '0').includes(q);
}
