import type { Message, Participant, Report, Sighting, Sos } from '@trace/schemas';

export type Verdict = { ok: true; detail: string } | { ok: false; reason: string };

const pass = (detail: string): Verdict => ({ ok: true, detail });
const fail = (reason: string): Verdict => ({ ok: false, reason });
const fromCallsign = (callsign: number | undefined) => (item: { callsign: number | null }) =>
  callsign === undefined || item.callsign === callsign;

/** An SOS is waiting for the commander, from the searcher when a callsign is given. */
export function verifySos(list: Sos[], callsign?: number): Verdict {
  const open = list.filter((sos) => sos.status === 'active' && fromCallsign(callsign)(sos.sender));
  return open.length > 0
    ? pass(`${open.length} active SOS`)
    : fail(`no active SOS${callsign === undefined ? '' : ` from ${callsign}`}`);
}

/** A report with its photo reached the commander. */
export function verifyReport(list: Report[], callsign?: number): Verdict {
  const mine = list.filter((report) => fromCallsign(callsign)(report.reportedBy));
  if (mine.length === 0) return fail(`no report${callsign === undefined ? '' : ` from ${callsign}`}`);
  return mine.some((report) => report.hasPhoto)
    ? pass(`${mine.length} report(s), with a photo`)
    : fail('the report arrived without its photo');
}

/** A searcher's sighting reached the commander. */
export function verifySighting(list: Sighting[], callsign?: number): Verdict {
  const mine = list.filter(
    (sighting) => sighting.reportedBy.role === 'searcher' && fromCallsign(callsign)(sighting.reportedBy),
  );
  return mine.length > 0 ? pass(`${mine.length} sighting(s)`) : fail('no sighting from a searcher');
}

/** The searcher's phone sent a position, and the route holds points. */
export function verifyLocation(participant: Participant, routePoints: number): Verdict {
  if (!participant.position) return fail(`${participant.callsign} has no last position`);
  return routePoints > 0
    ? pass(`position set, ${routePoints} route point(s)`)
    : fail(`${participant.callsign} has no route points`);
}

/** The newest critical message, or else the newest message, was read (acknowledged, when critical) by the searcher, or by everyone without a callsign. */
export function verifyAck(messages: Message[], callsign?: number): Verdict {
  // The newest critical message when there is one: pause and resume send their own messages after it.
  const newest = messages
    .filter((m) => m.recipients.some(fromCallsign(callsign)))
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const latest = newest.find((m) => m.urgency === 'critical') ?? newest[0];
  if (!latest) return fail(`no message was sent${callsign === undefined ? '' : ` to ${callsign}`}`);
  const wanted = latest.urgency === 'critical' ? ['acknowledged'] : ['read', 'acknowledged'];
  const recipients = latest.recipients.filter(fromCallsign(callsign));
  const waiting = recipients.filter((r) => !wanted.includes(r.status)).map((r) => `${r.callsign}:${r.status}`);
  return waiting.length === 0
    ? pass(`${latest.urgency} message ${wanted[0]}`)
    : fail(`not ${wanted[0]} yet: ${waiting.join(', ')}`);
}

/** The searcher is in the given participation status or search-task status (e.g. active, searching, paused). */
export function verifySearcher(participant: Participant, expected: string): Verdict {
  const actual = [participant.status, participant.taskStatus];
  return actual.some((status) => status === expected)
    ? pass(`${participant.callsign} is ${expected}`)
    : fail(`${participant.callsign} is ${actual.join('/')} not ${expected}`);
}
