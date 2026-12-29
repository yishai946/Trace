import { TIMELINE_EVENT_TYPES } from '@trace/domain';
import type { TimelineEvent } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { eventSamples, lkpMovedEvent } from '../fixtures';
import {
  CATEGORY_OF,
  TIMELINE_CATEGORIES,
  describeEvent,
  formatEventTime,
  recentChanges,
  spansDays,
  spansDaysOf,
} from '.';

const text = (event: TimelineEvent) =>
  describeEvent(event)
    .segments.map((s) => (typeof s === 'string' ? s : `[${s.callsign}]`))
    .join('');

const withDetails = <T extends TimelineEvent>(event: T, details: object): TimelineEvent =>
  ({ ...event, details }) as TimelineEvent;

describe('describeEvent', () => {
  it('words the mission and polygon events', () => {
    expect(text(eventSamples['mission.created'])).toBe('המסע נוצר, מסע 0412');
    expect(text(eventSamples['polygon.created'])).toBe('ואדי צפוני נוצר');
    expect(text(eventSamples['polygon.deleted'])).toBe('פוליגון 2 נמחק מהמפה');
  });

  it('words a polygon marked Completed, with the tasks that ended, and its return to Active', () => {
    expect(text(eventSamples['polygon.completed'])).toBe('ואדי צפוני סומן כהושלם, 2 משימות חיפוש הסתיימו');
    const withTasks = (endedTasks: number): TimelineEvent => ({
      ...eventSamples['polygon.completed'],
      type: 'polygon.completed',
      details: { endedTasks },
    });
    expect(text(withTasks(1))).toBe('ואדי צפוני סומן כהושלם, משימת חיפוש אחת הסתיימה');
    expect(text(withTasks(0))).toBe('ואדי צפוני סומן כהושלם');
    expect(text(eventSamples['polygon.reactivated'])).toBe('ואדי צפוני הוחזר לפעיל');
    expect(describeEvent(eventSamples['polygon.completed'])).toMatchObject({
      badge: 'פוליגון',
      destination: 'polygons',
    });
    expect(CATEGORY_OF['polygon.completed']).toBe('search');
    expect(CATEGORY_OF['polygon.reactivated']).toBe('search');
  });

  it('words a change of the mission details by what changed, with no destination', () => {
    const view = describeEvent(eventSamples['mission.details_changed']);
    expect(view).toMatchObject({ badge: 'פרטי מסע', danger: false, destination: null });
    expect(text(eventSamples['mission.details_changed'])).toBe('עודכנו: תיאור / לבוש, מידע רלוונטי');
    expect(CATEGORY_OF['mission.details_changed']).toBe('mission');
  });

  it('words a change of the behavioural profile by what changed, with no destination', () => {
    const view = describeEvent(eventSamples['mission.profile_changed']);
    expect(view).toMatchObject({ badge: 'פרופיל נעדר', danger: false, destination: null });
    expect(text(eventSamples['mission.profile_changed'])).toBe('הפרופיל ההתנהגותי עודכן: קטגוריה, ניידות');
    expect(CATEGORY_OF['mission.profile_changed']).toBe('mission');
  });

  it('says whether the LKP was set or updated', () => {
    expect(text(eventSamples['lkp.changed'])).toBe('נראה לאחרונה נקבע ראשונית');
    const updated = withDetails(eventSamples['lkp.changed'], {
      observedAt: '2026-10-03T12:00:00.000Z',
      previousObservedAt: '2026-10-03T10:00:00.000Z',
    });
    expect(text(updated)).toBe(
      `נראה לאחרונה עודכן ל-${formatEventTime('2026-10-03T12:00:00.000Z', false)}, קודם ${formatEventTime('2026-10-03T10:00:00.000Z', false)}`,
    );

    const older = withDetails(eventSamples['lkp.changed'], {
      observedAt: '2026-10-03T12:00:00.000Z',
      previousObservedAt: '2026-10-01T10:00:00.000Z',
    });
    expect(text(older)).toContain('01/10/2026');
  });

  it('counts the searchers left outside a changed boundary', () => {
    const changed = eventSamples['polygon.boundary_changed'];
    expect(text(changed)).toBe('הגבול של ואדי צפוני שונה');
    expect(text(withDetails(changed, { searchersOutside: 1 }))).toBe('הגבול של ואדי צפוני שונה, מחפש אחד מחוץ לגבול');
    expect(text(withDetails(changed, { searchersOutside: 3 }))).toBe('הגבול של ואדי צפוני שונה, 3 מחפשים מחוץ לגבול');
  });

  it('marks SOS as danger and starts it with the callsign', () => {
    const sos = describeEvent(eventSamples['sos.activated']);
    expect(sos.danger).toBe(true);
    expect(sos.badge).toBe('SOS');
    expect(sos.segments[0]).toEqual({ callsign: 7 });
    expect(text(eventSamples['sos.activated'])).toBe('[7] אלון שגיא הפעיל SOS, חורשת אורנים');
  });

  it('words a closed SOS with who closed it (a sender cancels), in red like every SOS row', () => {
    expect(describeEvent(eventSamples['sos.closed']).danger).toBe(true);
    expect(text(eventSamples['sos.closed'])).toBe('מנהל סגר את ה-SOS, חורשת אורנים');
    const bySender = { ...eventSamples['sos.activated'], type: 'sos.closed' as const, details: {} };
    expect(text(bySender)).toBe('[7] אלון שגיא ביטל את ה-SOS, חורשת אורנים');
  });

  it('names whose SOS the commander closed, when the sender is known', () => {
    const closed = eventSamples['sos.closed'];
    const senderOf = (id: string) => (id === closed.subject.id ? { callsign: 7, name: 'אלון שגיא' } : undefined);
    const view = describeEvent(closed, senderOf);
    expect(view.segments.map((s) => (typeof s === 'string' ? s : `[${s.callsign}]`)).join('')).toBe(
      'מנהל סגר את ה-SOS של [7] אלון שגיא, חורשת אורנים',
    );
    expect(text(closed)).toBe('מנהל סגר את ה-SOS, חורשת אורנים');
    expect(describeEvent(closed, () => undefined).segments).toEqual(describeEvent(closed).segments);
  });

  it('words the events whose actions come later', () => {
    expect(text(eventSamples['mission.paused'])).toBe('המסע הושהה');
    expect(text(eventSamples['mission.resumed'])).toBe('המסע חודש');
    expect(text(eventSamples['mission.ended'])).toBe('המסע הסתיים, הנעדר אותר');
    expect(
      text(
        withDetails(eventSamples['mission.ended'], {
          outcome: 'located',
          located: { version: 3, insideMap: true, probability: 0.012, containment: 0.62 },
        }),
      ),
    ).toBe('המסע הסתיים, הנעדר אותר, בתוך האזור שמחזיק 62% מההסתברות');
    expect(
      text(
        withDetails(eventSamples['mission.ended'], {
          outcome: 'located',
          located: { version: 3, insideMap: false, probability: null, containment: null },
        }),
      ),
    ).toBe('המסע הסתיים, הנעדר אותר, מחוץ לגבולות מפת ההסתברות');
    expect(text(withDetails(eventSamples['mission.ended'], { outcome: 'stopped' }))).toBe('המסע הסתיים, החיפוש הופסק');
    expect(text(withDetails(eventSamples['mission.ended'], { outcome: 'stopped', reason: 'weather' }))).toBe(
      'המסע הסתיים, החיפוש הופסק: מזג אוויר ותנאי שטח',
    );
    expect(text(eventSamples['search.started'])).toBe('[7] אלון שגיא התחיל חיפוש בחורשת אורנים');
    expect(text(eventSamples['report.submitted'])).toBe('מפגע, מדרון חלק, מ-[7] אלון שגיא');
    expect(text(eventSamples['sighting.added'])).toBe('[7] אלון שגיא הוסיף תצפית (עד ראייה)');
    expect(
      text({
        ...eventSamples['sighting.added'],
        actor: { kind: 'commander', userId: eventSamples['mission.created'].id, name: 'מנהל' },
      }),
    ).toBe('מנהל הוסיף תצפית (עד ראייה)');
    expect(text(eventSamples['probability.version_created'])).toBe('גרסה 2 של מפת ההסתברות חושבה: נראה לאחרונה עודכן');
    expect(describeEvent(eventSamples['probability.version_created']).destination).toBe('map');
    expect(text(eventSamples['sighting.heatmap_changed'])).toBe('מנהל הכליל תצפית (עד ראייה) במפת החום');
    expect(
      text({
        type: 'sighting.heatmap_changed',
        id: eventSamples['sighting.heatmap_changed'].id,
        missionId: eventSamples['sighting.heatmap_changed'].missionId,
        occurredAt: eventSamples['sighting.heatmap_changed'].occurredAt,
        actor: eventSamples['sighting.heatmap_changed'].actor,
        subject: eventSamples['sighting.heatmap_changed'].subject,
        details: { included: false, source: 'self' },
      }),
    ).toBe('מנהל הסיר תצפית (ראה בעצמו) ממפת החום');
    expect(text(eventSamples['coverage.threshold_reached'])).toBe('ואדי צפוני הגיע ל-80% כיסוי');
    expect(text(eventSamples['contact.lost'])).toBe('אבד קשר עם [7] אלון שגיא');
    expect(text(eventSamples['contact.restored'])).toBe('הקשר עם [7] אלון שגיא חזר');
    expect(text(eventSamples['gps.lost_escalated'])).toBe('אין GPS אצל [7] אלון שגיא מ-16:50');
    expect(text(eventSamples['contact.no_updates'])).toBe('אין עדכונים מ-[7] אלון שגיא מאז 16:50');
    expect(text(eventSamples['battery.low'])).toBe('הסוללה של [7] אלון שגיא נמוכה, 19%');
  });

  it('words leaving the polygon as a warning with the distance, and the return as plain', () => {
    expect(text(eventSamples['searcher.left_polygon'])).toBe('[7] אלון שגיא יצא מהגבול של ואדי צפוני, 80 מ׳ מחוץ לו');
    expect(describeEvent(eventSamples['searcher.left_polygon'])).toMatchObject({ badge: 'גבול', warning: true });
    expect(text(eventSamples['searcher.returned_to_polygon'])).toBe('[7] אלון שגיא חזר לגבול של ואדי צפוני');
    expect(describeEvent(eventSamples['searcher.returned_to_polygon']).warning).toBe(false);
  });

  it('marks only a warning event, never an SOS, as a warning', () => {
    expect(describeEvent(eventSamples['sos.activated'])).toMatchObject({ danger: true, warning: false });
  });

  it('gives every type a badge and a category', () => {
    const categories = new Set(TIMELINE_CATEGORIES.map((c) => c.id));
    for (const type of TIMELINE_EVENT_TYPES) {
      expect(describeEvent(eventSamples[type]).badge, type).not.toBe('');
      expect(categories.has(CATEGORY_OF[type]), type).toBe(true);
    }
  });

  it('leads to the map for the LKP and polygon drawing, and to the screen of what the event is about otherwise', () => {
    const to = (destination: string) =>
      TIMELINE_EVENT_TYPES.filter((type) => describeEvent(eventSamples[type]).destination === destination);
    expect(to('map')).toEqual([
      'lkp.changed',
      'polygon.created',
      'polygon.boundary_changed',
      'probability.version_created',
    ]);
    expect(to('reports')).toEqual(['report.submitted']);
    expect(to('sightings')).toEqual(['sighting.added', 'sighting.heatmap_changed']);
    expect(to('messages')).toEqual(['message.sent']);
    // An SOS row is its own entry: it leads nowhere else.
    expect(describeEvent(eventSamples['sos.activated']).destination).toBeNull();
    expect(to('polygons')).toContain('polygon.renamed');
    expect(to('searchers')).toContain('participant.assigned');
    expect(describeEvent(eventSamples['mission.paused']).destination).toBeNull();
  });

  it('words finishing a search, a rename, an assignment, a join, an end of activity and a message', () => {
    expect(text(eventSamples['search.finished'])).toBe('[7] אלון שגיא סיים חיפוש בחורשת אורנים');
    expect(text(eventSamples['polygon.renamed'])).toBe('שם הפוליגון "פוליגון 1" שונה ל"ואדי צפוני"');
    expect(text(eventSamples['participant.assigned'])).toBe('[7] אלון שגיא הועבר מחורשת אורנים לואדי צפוני');
    const first = withDetails(eventSamples['participant.assigned'], {
      polygonId: 'p',
      polygonName: 'ואדי צפוני',
      previousPolygonName: null,
    });
    expect(text(first)).toBe('[7] אלון שגיא שובץ לואדי צפוני');
    expect(text(eventSamples['participant.joined'])).toBe('[7] אלון שגיא הצטרף למסע');
    expect(text(withDetails(eventSamples['participant.joined'], { rejoined: true }))).toBe('[7] אלון שגיא חזר למסע');
    expect(text(eventSamples['participant.ended'])).toBe('[7] אלון שגיא: סיום פעילות על ידי המנהל');
    expect(text(eventSamples['message.sent'])).toBe('נשלחה הודעה קריטית ל-3 מחפשים');
    const one = withDetails(eventSamples['message.sent'], { urgency: 'normal', recipients: 1 });
    expect(text(one)).toBe('נשלחה הודעה רגילה למחפש אחד');
    expect(describeEvent(eventSamples['message.sent']).warning).toBe(true);
    expect(describeEvent(one).warning).toBe(false);
    expect(CATEGORY_OF['participant.assigned']).toBe('people');
    expect(CATEGORY_OF['message.sent']).toBe('messages');
  });
});

describe('formatEventTime', () => {
  // 13:58 UTC is 16:58 in Israel (UTC+3 on 3 October 2026).
  const iso = '2026-10-03T13:58:00.000Z';

  it('shows the time in 24 hours, with the date when asked', () => {
    expect(formatEventTime(iso, false)).toBe('16:58');
    expect(formatEventTime(iso, true)).toBe('\u200E03/10/2026, 16:58');
  });

  it('shows Israel time whatever the time zone of the computer', () => {
    expect(formatEventTime('2026-10-03T21:30:00.000Z', true)).toBe('\u200E04/10/2026, 00:30');
  });
});

describe('spansDays', () => {
  const at = (day: number, hour: number): TimelineEvent => ({
    ...eventSamples['polygon.created'],
    occurredAt: new Date(Date.UTC(2026, 9, day, hour - 3)).toISOString(),
  });

  it('is true when the first and last events fall on different days', () => {
    expect(spansDays([at(3, 23), at(4, 1)])).toBe(true);
  });

  it('is false within one day, and for no events', () => {
    expect(spansDays([at(3, 1), at(3, 23)])).toBe(false);
    expect(spansDays([])).toBe(false);
  });
});

describe('recentChanges', () => {
  const moved = lkpMovedEvent;

  it('keeps the details changes and the LKP that moved, newest first', () => {
    const history = [
      eventSamples['mission.created'],
      moved,
      eventSamples['polygon.created'],
      eventSamples['mission.details_changed'],
    ];
    expect(recentChanges(history).map((event) => event.type)).toEqual(['mission.details_changed', 'lkp.changed']);
    expect(history).toHaveLength(4);
  });

  it('shows a pause and a resume of the mission as changes', () => {
    const history = [eventSamples['mission.created'], eventSamples['mission.paused'], eventSamples['mission.resumed']];
    expect(recentChanges(history).map((event) => event.type)).toEqual(['mission.resumed', 'mission.paused']);
  });

  it('leaves out the LKP set when the mission was created', () => {
    expect(recentChanges([eventSamples['mission.created'], eventSamples['lkp.changed']])).toEqual([]);
  });
});

describe('spansDaysOf', () => {
  it('compares Israel days, not UTC days', () => {
    expect(spansDaysOf(['2026-11-08T21:50:00Z', '2026-11-08T22:15:00Z'])).toBe(true);
    expect(spansDaysOf(['2026-11-08T10:00:00Z', '2026-11-08T11:00:00Z'])).toBe(false);
  });
});

describe('a suggested profile (UC-C22)', () => {
  it('reads as a request, and a change names what was adopted', () => {
    expect(text(eventSamples['mission.profile_suggested'])).toBe('התבקשה הצעת פרופיל מהתיאור: קטגוריה, ניידות');
    const changed = eventSamples['mission.profile_changed'];
    if (changed.type !== 'mission.profile_changed') throw new Error('unexpected sample');
    const adopted = { ...changed, details: { ...changed.details, adopted: { mobility: 'limited' as const } } };
    expect(text(adopted)).toContain('אומץ מההצעה: ניידות: מוגבלת');
  });
});
