import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LkpPanel } from '.';
import { lkps, mission, sightingA, sightingB, sightingC } from '../fixtures';

const handlers = () => ({
  onRetry: vi.fn(),
  onStartAdd: vi.fn(),
  onCancelAdd: vi.fn(),
  onSubmit: vi.fn(),
  onDecide: vi.fn(),
  onIncludeInHeatmap: vi.fn(),
  onClose: vi.fn(),
  onEdit: vi.fn(),
  onShowPoint: vi.fn(),
});

type Props = Partial<Parameters<typeof LkpPanel>[0]>;

const base: Parameters<typeof LkpPanel>[0] = {
  mission,
  lkps,
  sightings: [sightingA, sightingB],
  loading: false,
  loadFailed: false,
  canChange: true,
  busy: false,
  error: null,
  selectedSightingId: null,
  adding: null,
  ...handlers(),
};

function renderPanel(props: Props = {}) {
  const h = handlers();
  render(<LkpPanel {...base} {...h} {...props} />);
  return h;
}

// The fixtures are from 3 October 2026: on that day a time reads without its date.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-03T15:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

const openSightings = () => fireEvent.click(screen.getByRole('tab', { name: /^תצפיות/ }));

/** The sightings on the timeline, newest first. */
const timelineRows = () => within(screen.getByRole('list', { name: 'תצפיות' })).getAllByRole('listitem');

describe('LkpPanel', () => {
  it('closes the comparison once the sighting is no longer a candidate', () => {
    const panel = (lkpCandidate: boolean) => <LkpPanel {...base} sightings={[{ ...sightingB, lkpCandidate }]} />;
    const view = render(panel(true));
    openSightings();
    fireEvent.click(screen.getByRole('button', { name: 'הפוך לנראה לאחרונה' }));
    expect(screen.getByRole('dialog', { name: 'הפיכה לנראה לאחרונה' })).toBeInTheDocument();
    view.rerender(panel(false));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not show the rally point: it has its own page', () => {
    renderPanel();
    expect(screen.queryByRole('region', { name: 'נקודת כינוס' })).toBeNull();
  });

  it('shows the current LKP with its time, who set it and its coordinates', () => {
    renderPanel();
    const panel = screen.getByRole('complementary', { name: 'נראה לאחרונה ותצפיות' });
    expect(within(panel).getByRole('tab', { name: /^תצפיות \(2\)/ })).toBeTruthy();
    expect(within(panel).getByText('13:05')).toBeTruthy();
    expect(within(panel).getByText('הוגדר על ידי ישי')).toBeTruthy();
    const coordinates = within(panel).getByText('31.7690, 35.1370');
    expect(coordinates.getAttribute('dir')).toBe('ltr');
  });

  it('folds the past LKPs under the current one and opens them on demand', () => {
    renderPanel();
    expect(screen.queryByRole('list', { name: 'היסטוריה' })).toBeNull();
    const toggle = screen.getByRole('button', { name: /היסטוריית נקודות/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    const history = screen.getByRole('list', { name: 'היסטוריה' });
    // The coordinates read left to right inside the right-to-left sentence.
    expect(within(history).getByText('31.7398, 35.1398').getAttribute('dir')).toBe('ltr');
    expect(within(history).getByText('12:10')).toBeTruthy();
  });

  it('says so when there are no past LKPs', () => {
    renderPanel({ lkps: [lkps[0]!] });
    fireEvent.click(screen.getByRole('button', { name: /היסטוריית נקודות \(0\)/ }));
    expect(screen.getByText('אין נקודות נראה לאחרונה קודמות.')).toBeTruthy();
  });

  it('puts the decision on the candidate row: make it the LKP, or reject it', () => {
    const h = renderPanel();
    openSightings();
    const first = timelineRows()[1]!;
    expect(within(first).getByText('מוצע כנראה לאחרונה')).toBeTruthy();
    expect(within(first).getByText('עד ראייה')).toBeTruthy();
    expect(within(first).getByText('מטייל ראה אדם עם כובע אפור')).toBeTruthy();
    fireEvent.click(within(first).getByRole('button', { name: 'הפוך לנראה לאחרונה' }));
    const asked = screen.getByRole('dialog', { name: 'הפיכה לנראה לאחרונה' });
    expect(within(asked).queryByRole('button', { name: 'שמור כתצפית בלבד' })).toBeNull();
    fireEvent.click(within(asked).getByRole('button', { name: 'הפוך לנראה לאחרונה' }));
    expect(h.onDecide).toHaveBeenCalledWith(sightingA.id, 'accepted');
    fireEvent.click(within(first).getByRole('button', { name: 'דחה' }));
    expect(h.onDecide).toHaveBeenCalledWith(sightingA.id, 'rejected');
  });

  describe('the heat-map clue (UC-C29)', () => {
    it('includes a sighting that is not the LKP in the heat map with one button', () => {
      const h = renderPanel({ sightings: [sightingB] });
      openSightings();
      const row = timelineRows()[0]!;
      fireEvent.click(within(row).getByRole('button', { name: /הכלל במפת החום/ }));
      expect(h.onIncludeInHeatmap).toHaveBeenCalledWith(sightingB.id, true);
      expect(within(row).queryByText('במפת החום')).toBeNull();
    });

    it('shows a clue that is in the heat map, and lets it be removed without explaining the strength', () => {
      const h = renderPanel({ sightings: [{ ...sightingB, inHeatmap: true }] });
      openSightings();
      const row = timelineRows()[0]!;
      expect(within(row).getByText('במפת החום')).toBeTruthy();
      expect(within(row).queryByText(/הערכה שלנו/)).toBeNull();
      fireEvent.click(within(row).getByRole('button', { name: /הסר ממפת החום/ }));
      expect(h.onIncludeInHeatmap).toHaveBeenCalledWith(sightingB.id, false);
    });

    it('has no button for the sighting that became the LKP, or when the mission cannot change', () => {
      renderPanel({ sightings: [{ ...sightingB, lkpDecision: 'accepted', lkpCandidate: false }] });
      openSightings();
      expect(screen.queryByRole('button', { name: /מפת החום/ })).toBeNull();
    });

    it('is disabled while another request runs', () => {
      renderPanel({ sightings: [sightingB], busy: true });
      openSightings();
      expect((screen.getByRole('button', { name: /הכלל במפת החום/ }) as HTMLButtonElement).disabled).toBe(true);
    });
  });

  it('lists the sightings newest first', () => {
    renderPanel({ sightings: [sightingA, sightingC, sightingB] });
    openSightings();
    const numbers = timelineRows().map((row) => row.querySelector('span[aria-hidden="true"] > span')?.textContent);
    expect(numbers).toEqual(['3', '2', '1']);
  });

  it('shows no decision buttons once no sighting is a candidate', () => {
    renderPanel({ sightings: [sightingB] });
    openSightings();
    expect(screen.queryByRole('button', { name: 'הפוך לנראה לאחרונה' })).toBeNull();
    const [row] = timelineRows();
    expect(within(row!).getByText('נדחה')).toBeTruthy();
    expect(within(row!).getByText('מנהל')).toBeTruthy();
    expect(within(row!).queryByRole('button', { name: 'דחה' })).toBeNull();
  });

  it('lists a searcher’s sighting with its callsign and name', () => {
    renderPanel({ sightings: [sightingA, sightingC] });
    openSightings();
    const [first] = timelineRows();
    expect(within(first!).getByText('מחפש')).toBeTruthy();
    expect(within(first!).getByText('07')).toBeTruthy();
    expect(within(first!).getByText('אלון שגיא')).toBeTruthy();
    expect(within(first!).getByText('מוצע כנראה לאחרונה')).toBeTruthy();
  });

  it('marks the selected sighting', () => {
    renderPanel({ selectedSightingId: sightingB.id });
    const rows = screen.getAllByRole('listitem').filter((li) => li.hasAttribute('aria-current'));
    expect(rows).toHaveLength(1);
    expect(within(rows[0]!).getByText('נדחה')).toBeTruthy();
  });

  it('shows loading, failure with retry, and empty states', () => {
    renderPanel({ loading: true, sightings: undefined });
    openSightings();
    expect(screen.getByText('טוען תצפיות…')).toBeTruthy();
  });

  it('offers a retry when the sightings did not load', () => {
    const h = renderPanel({ loadFailed: true, sightings: undefined });
    openSightings();
    expect(screen.getByRole('alert').textContent).toContain('התצפיות לא נטענו.');
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(h.onRetry).toHaveBeenCalledOnce();
  });

  it('says so when there are no sightings', () => {
    renderPanel({ sightings: [] });
    openSightings();
    expect(screen.getByText('אין תצפיות עדיין.')).toBeTruthy();
  });

  it('blocks adding and deciding when changes are not allowed', () => {
    renderPanel({ canChange: false });
    openSightings();
    expect(screen.getByRole('button', { name: 'הוסף תצפית' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'הפוך לנראה לאחרונה' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'דחה' }).hasAttribute('disabled')).toBe(true);
  });

  it('is read-only once the mission ended', () => {
    renderPanel({ mission: { ...mission, status: 'ended_located' }, canChange: false });
    expect(screen.getByText('המסע הסתיים. נראה לאחרונה ותצפיות לקריאה בלבד.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'הוסף תצפית' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'הפוך לנראה לאחרונה' })).toBeNull();
  });

  it('shows an action error as an alert', () => {
    renderPanel({ error: 'השינוי לא נשמר. נסו שוב.' });
    expect(screen.getByRole('alert').textContent).toBe('השינוי לא נשמר. נסו שוב.');
  });

  it('starts adding from the add button and closes with the close button', () => {
    const h = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'הוסף תצפית' }));
    expect(h.onStartAdd).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(h.onClose).toHaveBeenCalledOnce();
  });

  it('counts the sightings on their tab', () => {
    renderPanel({ sightings: [sightingA] });
    expect(screen.getByRole('tab', { name: 'תצפיות (1) · 1 לאישור' })).toBeTruthy();
  });

  it('starts on the current point, and opens the sightings for a sighting chosen later', () => {
    const view = render(<LkpPanel {...base} selectedSightingId={null} />);
    expect(screen.getByRole('tab', { name: 'נקודה נוכחית' }).getAttribute('aria-selected')).toBe('true');
    view.rerender(<LkpPanel {...base} selectedSightingId={sightingB.id} />);
    expect(screen.getByRole('tab', { name: /^תצפיות/ }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('LkpPanel: showing a point on the map', () => {
  const button = (name: string) => screen.getByRole('button', { name });

  it('shows the coordinates of every sighting, and shows it on the map when pressed', () => {
    const { onShowPoint } = renderPanel();
    openSightings();
    const second = button('הצג במפה: תצפית 2, 31.7712, 35.1441');
    expect(second.textContent).toBe('31.7712, 35.1441');
    fireEvent.click(second);
    expect(onShowPoint).toHaveBeenCalledWith(sightingB.id);
  });

  it('shows the current LKP on the map from its coordinates or from its card', () => {
    const { onShowPoint } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /^הצג במפה: נראה לאחרונה נוכחי/ }));
    fireEvent.click(screen.getByRole('region', { name: 'נראה לאחרונה נוכחי' }));
    expect(onShowPoint.mock.calls).toEqual([['lkp'], ['lkp']]);
  });

  it('shows a sighting from a click on its row, but not from a click on a decision button', () => {
    const { onShowPoint, onDecide } = renderPanel({ sightings: [sightingA] });
    openSightings();
    fireEvent.click(screen.getByRole('button', { name: 'דחה' }));
    expect(onDecide).toHaveBeenCalled();
    expect(onShowPoint).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('מטייל ראה אדם עם כובע אפור'));
    expect(onShowPoint).toHaveBeenCalledWith(sightingA.id);
  });

  it('does nothing on a click in the history of earlier points', () => {
    const { onShowPoint } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /היסטוריית נקודות/ }));
    fireEvent.click(within(screen.getByRole('list', { name: 'היסטוריה' })).getAllByRole('listitem')[0]!);
    expect(onShowPoint).not.toHaveBeenCalled();
  });

  it('scrolls the chosen sighting into view', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderPanel({ selectedSightingId: sightingB.id });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  it('marks the current LKP card while it is the shown point', () => {
    renderPanel({ selectedSightingId: 'lkp' });
    expect(screen.getByRole('region', { name: 'נראה לאחרונה נוכחי' }).getAttribute('aria-current')).toBe('true');
  });
});

describe('an earlier point chosen on the map', () => {
  it('unfolds the history on the current tab and marks it', () => {
    renderPanel({ selectedSightingId: lkps[1]!.id });
    const rows = within(screen.getByRole('list', { name: 'היסטוריה' })).getAllByRole('listitem');
    expect(rows[0]?.getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('tab', { name: 'נקודה נוכחית' }).getAttribute('aria-selected')).toBe('true');
  });
});
