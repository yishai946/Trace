/** "הודעה חדשה אחת" or "N הודעות חדשות": Hebrew plural for the unread count on the messages tab and screen. */
export function newMessagesLabel(count: number): string {
  return count === 1 ? 'הודעה חדשה אחת' : `${count} הודעות חדשות`;
}
