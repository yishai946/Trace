/** The ready-made SOS messages. To drop the feature, remove this folder and its one use in `SosActivation`. */
export const QUICK_MESSAGES = ['נפלתי', 'נפצעתי', 'איבדתי כיוון', 'צריך מים'];

/**
 * The message after pressing a ready one. It replaces an empty or ready message, and is added after what the searcher
 * typed, so their words are never lost. A message that would pass the allowed length stays as it was.
 */
export function addQuickMessage(current: string, quick: string, maxLength: number): string {
  const typed = current.trim();
  if (!typed || QUICK_MESSAGES.includes(current)) return quick;
  if (typed.includes(quick)) return current;
  const next = `${typed}, ${quick}`;
  return next.length > maxLength ? current : next;
}
