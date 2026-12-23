import type { TimelineEvent } from '@trace/schemas';

type Segment = string | { callsign: number };

const SIGHTING_SOURCE_LABEL = { self: 'ראה בעצמו', witness: 'עד ראייה' } as const;

/** "[07] אלון שגיא הוסיף תצפית (עד ראייה)", or the commander's name when they added it. */
export function sightingSegments(event: Extract<TimelineEvent, { type: 'sighting.added' }>): Segment[] {
  const what = `הוסיף תצפית (${SIGHTING_SOURCE_LABEL[event.details.source]})`;
  const { actor } = event;
  if (actor.kind === 'searcher') return [{ callsign: actor.callsign }, ` ${actor.name} ${what}`];
  return [
    actor.kind === 'commander'
      ? `${actor.name} ${what}`
      : `נוספה תצפית (${SIGHTING_SOURCE_LABEL[event.details.source]})`,
  ];
}
