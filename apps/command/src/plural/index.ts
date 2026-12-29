/** A Hebrew count with its noun: "אזור אחד", "2 אזורים", "אין אזורים" for zero when `none` is given. */
export function countOf(count: number, one: string, many: string, none?: string): string {
  if (count === 0 && none) return none;
  return count === 1 ? one : `${count} ${many}`;
}

/**
 * What the number on a navigation item counts, for screen readers: the active SOS on the Timeline, otherwise what is new. A sighting
 * ("תצפית") and an SOS call ("קריאה") are feminine in Hebrew.
 */
export function navCount(view: string, count: number): string {
  if (view === 'timeline') return countOf(count, 'קריאת SOS פעילה אחת', 'קריאות SOS פעילות');
  if (view === 'sightings') return countOf(count, 'אחת חדשה', 'חדשות');
  return countOf(count, 'אחד חדש', 'חדשים');
}
