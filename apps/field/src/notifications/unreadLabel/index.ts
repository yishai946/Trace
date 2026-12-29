/** Hebrew plural for an unread count, as the screen reader hears it on the messages tab. */
export function unreadLabel(count: number): string {
  return count === 1 ? 'אחת שלא נקראה' : `${count} שלא נקראו`;
}
