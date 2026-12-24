/** A Hebrew count with its noun: "אזור אחד", "2 אזורים", "אין אזורים" for zero when `none` is given. */
export function countOf(count: number, one: string, many: string, none?: string): string {
  if (count === 0 && none) return none;
  return count === 1 ? one : `${count} ${many}`;
}
