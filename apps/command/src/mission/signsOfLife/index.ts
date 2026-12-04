import type { Participant, Report, Sos } from '@trace/schemas';

const later = (a: string | null, b: string) => (a === null || Date.parse(b) > Date.parse(a) ? b : a);

/**
 * A report or an SOS a searcher sent is a sign they are in contact, though the server counts only GPS points and
 * battery reports as updates (UC-S04, decision 44). The searcher's last update becomes the newest of them, so the
 * "no updates since" warning and time do not outlive what they sent. The same list comes back when nothing changed.
 */
export function withSignsOfLife(participants: Participant[], reports: Report[], sos: Sos[]): Participant[] {
  let changed = false;
  const result = participants.map((p) => {
    const signs = [
      ...reports
        .filter((r) => r.reportedBy.role === 'searcher' && r.reportedBy.callsign === p.callsign)
        .map((r) => r.createdAt),
      ...sos.filter((s) => s.sender.participantId === p.id).map((s) => s.activatedAt),
    ];
    const lastUpdateAt = signs.reduce<string | null>(later, p.lastUpdateAt);
    if (lastUpdateAt === p.lastUpdateAt) return p;
    changed = true;
    return { ...p, lastUpdateAt };
  });
  return changed ? result : participants;
}
