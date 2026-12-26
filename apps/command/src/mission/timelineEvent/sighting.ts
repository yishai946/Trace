import type { TimelineEvent } from '@trace/schemas';

type Segment = string | { callsign: number };

const SIGHTING_SOURCE_LABEL = { self: 'ראה בעצמו', witness: 'עד ראייה' } as const;

/** "מנהל הכליל תצפית (עד ראייה) במפת החום", or "הסיר ... ממפת החום". */
export function heatmapSegments(event: Extract<TimelineEvent, { type: 'sighting.heatmap_changed' }>): Segment[] {
  const { actor, details } = event;
  const what = `${details.included ? 'הכליל' : 'הסיר'} תצפית (${SIGHTING_SOURCE_LABEL[details.source]})`;
  const where = details.included ? 'במפת החום' : 'ממפת החום';
  return [`${actor.kind === 'commander' ? `${actor.name} ` : ''}${what} ${where}`];
}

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
