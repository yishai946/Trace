/** The ready-made SOS messages. To drop the feature, remove this folder and its one use in `SosActivation`. */
export const QUICK_MESSAGES = ['נפלתי', 'נפצעתי', 'איבדתי כיוון', 'צריך מים'];

/**
 * The message after pressing a ready one. It replaces an empty or ready message, a second press takes it back, and
 * after what the searcher typed it is added, so their words are never lost. A message that would pass the allowed
 * length stays as it was.
 */
export function addQuickMessage(current: string, quick: string, maxLength: number): string {
  const trimmed = current.trim();
  if (trimmed === quick) return '';
  if (!trimmed || QUICK_MESSAGES.includes(trimmed)) return quick;
  const typed = trimmed.replace(/[\s,.]+$/, '');
  if (typed.split(', ').includes(quick)) return current;
  const next = typed ? `${typed}, ${quick}` : quick;
  return next.length > maxLength ? current : next;
}
