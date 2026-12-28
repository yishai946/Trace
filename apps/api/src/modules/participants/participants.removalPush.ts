import type { PushMessage } from '../notifications/pushSender';

/** The searcher's push when the commander removes them from the mission (UC-C18 step 4). */
export function removedPush(): PushMessage {
  return { title: 'הפעילות שלך הסתיימה', body: 'המנהל הוציא אותך ממסע החיפוש.' };
}

/** The searcher's push when the commander takes them off their polygon (decision 136). */
export function unassignedPush(): PushMessage {
  return { title: 'השיבוץ שלך בוטל', body: 'המתן לשיבוץ חדש מהמנהל.' };
}
