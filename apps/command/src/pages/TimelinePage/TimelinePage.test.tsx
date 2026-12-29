import type { TimelineEvent } from '@trace/schemas';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TimelinePage, type TimelinePageProps } from '.';
import { eventSamples, sosActive, sosClosed, timelineEvents } from '../../mission/fixtures';
import { formatEventTime } from '../../mission/timelineEvent';

const props = (overrides: Partial<TimelinePageProps> = {}): TimelinePageProps => ({
  events: timelineEvents,
  loadFailed: false,
  onRetry: vi.fn(),
  onGo: vi.fn(),
  ...overrides,
});

const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);

const list = () => screen.getByRole('table').parentElement as HTMLElement;

const scrollListTo = (top: number) => {
  list().scrollTop = top;
  fireEvent.scroll(list());
};

/** `count` polygon events, one minute apart, oldest first. */
const manyEvents = (count: number): TimelineEvent[] =>
  Array.from({ length: count }, (_, i) => ({
    ...eventSamples['polygon.created'],
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    occurredAt: new Date(Date.UTC(2026, 9, 3, 10, i)).toISOString(),
    subject: { ...eventSamples['polygon.created'].subject, label: `פוליגון ${i + 1}` },
  }));

describe('TimelinePage', () => {
  it('on the phone shows its bar with the title and the connection', () => {
    render(
      <TimelinePage
        {...props({ phone: { connection: { state: 'up', label: 'מחובר', detail: 'החיבור לשרת תקין.' } } })}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'ציר זמן מבצעי' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('מחובר');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('names the sender of an SOS the commander closed', () => {
    const closed = {
      ...eventSamples['sos.closed'],
      subject: { ...eventSamples['sos.closed'].subject, id: sosActive.id },
    };
    render(<TimelinePage {...props({ events: [closed], sos: [sosActive] })} />);
    const row = rows()[0] as HTMLElement;
    expect(row.textContent).toContain('סגר את ה-SOS של');
    expect(row.textContent).toContain(sosActive.sender.name);
    expect(within(row).getByText('04')).toBeTruthy();
  });

  it('lists the newest event first', () => {
    render(<TimelinePage {...props()} />);

    expect(rows()).toHaveLength(timelineEvents.length);
    expect(within(rows()[0] as HTMLElement).getByText(/הפעיל SOS/)).toBeTruthy();
    expect(within(rows().at(-1) as HTMLElement).getByText('המסע נוצר, מסע 0412')).toBeTruthy();
  });

  it('states how many events there are and the span they cover', () => {
    render(<TimelinePage {...props()} />);

    const first = formatEventTime(eventSamples['mission.created'].occurredAt, false);
    const last = formatEventTime(eventSamples['sos.activated'].occurredAt, false);
    const meta = screen.getByText(/אירועים משמעותיים/);
    expect(meta.textContent).toBe(`5 אירועים משמעותיים, מ-${first} עד ${last}, מהחדש לישן`);
  });

  it('words a single event on its own', () => {
    render(<TimelinePage {...props({ events: [eventSamples['mission.created']] })} />);

    const time = formatEventTime(eventSamples['mission.created'].occurredAt, false);
    expect(screen.getByText(/אירוע משמעותי אחד/).textContent).toBe(`אירוע משמעותי אחד, ב-${time}`);
  });

  it('offers "הכל" and only the kinds that have events, with counts', () => {
    render(<TimelinePage {...props()} />);

    const group = screen.getByRole('radiogroup', { name: 'סינון לפי סוג אירוע' });
    expect(
      within(group)
        .getAllByRole('radio')
        .map((chip) => chip.textContent),
    ).toEqual(['הכל 5', 'SOS 1', 'שינויי מסע 4']);
  });

  it('filters the rows by kind', () => {
    render(<TimelinePage {...props()} />);

    fireEvent.click(screen.getByRole('radio', { name: /שינויי מסע/ }));
    expect(rows()).toHaveLength(4);
    fireEvent.click(screen.getByRole('radio', { name: /הכל/ }));
    expect(rows()).toHaveLength(5);
  });

  it('shows a loading state, then an error with a retry', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<TimelinePage {...props({ events: undefined })} />);
    expect(screen.getByText('טוען ציר זמן…')).toBeTruthy();

    rerender(<TimelinePage {...props({ events: undefined, loadFailed: true, onRetry })} />);
    expect(screen.getByRole('alert').textContent).toContain('לא ניתן לטעון את ציר הזמן מהשרת.');
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('says so when the mission has no events yet', () => {
    render(<TimelinePage {...props({ events: [] })} />);

    expect(screen.getByText('אין עדיין אירועים במסע הזה.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('draws only the rows near the view of a long Timeline, and counts them all', () => {
    render(<TimelinePage {...props({ events: manyEvents(600) })} />);

    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '601');
    expect(rows().length).toBeLessThan(200);
    expect(rows()[0]).toHaveAttribute('aria-rowindex', '2');
    expect(screen.queryByRole('button', { name: 'טען אירועים קודמים' })).toBeNull();
  });

  it('reaches the oldest event by scrolling', () => {
    render(<TimelinePage {...props({ events: manyEvents(600) })} />);

    scrollListTo(600 * 40);

    expect(rows().at(-1)).toHaveTextContent('פוליגון 1');
    expect(rows().at(-1)).toHaveAttribute('aria-rowindex', '601');
  });

  it('goes back to the top when another kind is chosen', () => {
    render(<TimelinePage {...props({ events: manyEvents(600) })} />);
    scrollListTo(4000);

    fireEvent.click(screen.getAllByRole('radio')[1] as HTMLElement);

    expect(list().scrollTop).toBe(0);
  });

  it('keeps the row being read in place when a new event arrives', () => {
    const events = manyEvents(601);
    const { rerender } = render(<TimelinePage {...props({ events: events.slice(0, 600) })} />);
    scrollListTo(4000);
    const read = rows()[Math.floor(rows().length / 2)] as HTMLElement;
    const before = Number(read.getAttribute('aria-rowindex'));

    rerender(<TimelinePage {...props({ events })} />);

    expect(read).toBeInTheDocument();
    expect(read).toHaveAttribute('aria-rowindex', String(before + 1));
    expect(list().scrollTop).toBeGreaterThan(4000);
  });

  it('shows a new event at once when the list is at the top', () => {
    const events = manyEvents(601);
    const { rerender } = render(<TimelinePage {...props({ events: events.slice(0, 600) })} />);

    rerender(<TimelinePage {...props({ events })} />);

    expect(list().scrollTop).toBe(0);
    expect(rows()[0]).toHaveTextContent('פוליגון 601');
  });

  it('goes to the screen the event is about, named in its link', () => {
    const onGo = vi.fn();
    render(<TimelinePage {...props({ onGo })} />);

    fireEvent.click(within(rows()[2] as HTMLElement).getByRole('link', { name: /^מפה: / }));
    expect(onGo).toHaveBeenCalledWith('map');
    expect(screen.getAllByRole('link').map((l) => l.getAttribute('aria-label'))).toContain(
      'מפה: הגבול של ואדי צפוני שונה',
    );
    // An event with no screen of its own has no link.
    expect(within(rows().at(-1) as HTMLElement).queryByRole('link')).toBeNull();
  });

  it('shows the history of an ended mission: the page has no status gate', () => {
    render(<TimelinePage {...props({ events: [...timelineEvents, eventSamples['mission.ended']] })} />);

    expect(within(rows()[0] as HTMLElement).getByText('המסע הסתיים, הנעדר אותר')).toBeTruthy();
    expect(rows()).toHaveLength(6);
  });

  it('marks an SOS row as danger and shows the callsign as a chip', () => {
    render(<TimelinePage {...props()} />);

    const sos = rows()[0] as HTMLElement;
    expect(sos.getAttribute('data-danger')).toBe('true');
    expect(within(sos).getByText('07')).toBeTruthy();
    expect((rows()[1] as HTMLElement).getAttribute('data-danger')).toBeNull();
  });

  it('marks a searcher leaving the polygon as a warning, and its return as nothing special', () => {
    render(
      <TimelinePage
        {...props({ events: [eventSamples['searcher.left_polygon'], eventSamples['searcher.returned_to_polygon']] })}
      />,
    );

    const [returned, left] = [rows()[0] as HTMLElement, rows()[1] as HTMLElement];
    expect(within(left).getByText('גבול').getAttribute('data-warning')).toBe('true');
    expect(left.getAttribute('data-danger')).toBeNull();
    expect(within(returned).getByText('גבול').getAttribute('data-warning')).toBeNull();
  });

  it('shows what stays above the list, whatever the filter', () => {
    render(<TimelinePage {...props({ pinned: <p>SOS נעוץ</p> })} />);
    fireEvent.click(screen.getByRole('radio', { name: /שינויי מסע/ }));
    expect(screen.getByText('SOS נעוץ')).toBeInTheDocument();
  });

  it('adds the searcher message to an SOS row', () => {
    render(<TimelinePage {...props()} />);
    const { message } = eventSamples['sos.activated'].details as { message: string | null };
    expect(rows()[0]?.textContent).toContain(message ?? 'ללא הודעה');
  });

  it('names who closed an SOS and their role', () => {
    const closed = {
      ...eventSamples['sos.closed'],
      subject: { ...eventSamples['sos.closed'].subject, id: sosClosed.id },
    };
    render(<TimelinePage {...props({ events: [closed], sos: [sosClosed] })} />);
    expect(rows()[0]?.textContent).toContain('(מנהל מסע)');
    expect(rows()[0]?.getAttribute('data-danger')).toBe('true');
  });

  it('shows the SOS events and marks the one asked for', () => {
    const onSosRequestDone = vi.fn();
    const sosId = eventSamples['sos.activated'].subject.id;
    render(<TimelinePage {...props({ sosRequest: { sosId }, onSosRequestDone })} />);
    expect(screen.getByRole('radio', { name: /SOS/ })).toBeChecked();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]?.getAttribute('data-focused')).toBe('true');
    expect(onSosRequestDone).toHaveBeenCalled();
  });

  it('scrolls a long list to the SOS asked for, also when the events were already loaded', () => {
    const events: TimelineEvent[] = manyEvents(600).map((e) => ({
      ...eventSamples['sos.activated'],
      id: e.id,
      occurredAt: e.occurredAt,
      subject: { ...eventSamples['sos.activated'].subject, id: e.id },
    }));
    const oldest = events[0] as TimelineEvent;
    render(<TimelinePage {...props({ events, sosRequest: { sosId: oldest.subject.id } })} />);
    // jsdom moves the list without telling it that it scrolled.
    fireEvent.scroll(list());
    expect(list().scrollTop).toBeGreaterThan(0);
    expect(rows().some((row) => row.getAttribute('data-focused') === 'true')).toBe(true);
  });
});
