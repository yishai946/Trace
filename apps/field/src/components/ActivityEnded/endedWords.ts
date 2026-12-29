import type { Mission } from '@trace/schemas';

/** How the mission ended, said instead of a removal: Command ends every activity on the way to the end (#815). */
const MISSION_END: Partial<Record<Mission['status'], string>> = {
  ended_located: 'המנהל סיים את המסע כי הנעדר אותר.',
  ended_stopped: 'המנהל הפסיק את החיפוש.',
};

/** What the ended screen says: a removal is told as one, any other end thanks the searcher. */
export function endedWords(mission: Mission | undefined, removed: boolean, firstName: string | undefined) {
  const missionEnd = mission && MISSION_END[mission.status];
  const removedFromMission = removed && !missionEnd;
  const again = mission?.status === 'active' ? ', ואפשר להצטרף שוב' : '';
  const kept = `מעקב הבטיחות נפסק. ההשתתפות נשמרה בהיסטוריה${again}.`;
  const text = missionEnd ? `${missionEnd} ${kept}` : kept;
  const thanks = firstName ? `תודה, ${firstName}` : 'תודה';
  if (removedFromMission) {
    return { title: 'ההשתתפות הוסרה', heading: 'המנהל הסיר אותך מהמסע', text, removedFromMission };
  }
  return { title: missionEnd ? 'המסע הסתיים' : 'הפעילות הסתיימה', heading: thanks, text, removedFromMission };
}
