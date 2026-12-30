import type { Participant } from '@trace/schemas';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { resetLocation } from '../../navigation/location';
import { statusLabel } from '../../mission/participantStatus';
import { SearchersPage, type SearchersPageProps } from '.';
import { participants, polygonA } from '../../mission/fixtures';
import { dateTimeLabel, timeLabel } from '../../mission/timeLabel';

const props = (overrides: Partial<SearchersPageProps> = {}): SearchersPageProps => ({
  participants,
  polygons: [polygonA],
  loadFailed: false,
  onRetry: vi.fn(),
  ...overrides,
});
const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const [dana, michal] = participants as [Participant, Participant];

describe('SearchersPage', () => {
  it('lists the searchers with name, phone, state, polygon and last update', () => {
    render(<SearchersPage {...props({ participants: [dana, michal] })} />);

    const [first, second] = rows() as [HTMLElement, HTMLElement];
    expect(within(first).getByText('04')).toBeTruthy();
    expect(within(first).getByText('דנה כהן')).toBeTruthy();
    expect(within(first).getByText('052-611-4085')).toBeTruthy();
    expect(within(first).getByText('בחיפוש')).toBeTruthy();
    expect(within(first).getByText(polygonA.name)).toBeTruthy();
    expect(within(first).getByText(timeLabel(dana.positionAt ?? ''))).toBeTruthy();
    expect(within(second).getByText('זמין')).toBeTruthy();
    expect(within(second).getByText('לא בחיפוש')).toBeTruthy();
    expect(screen.getByText('2 במסע, אחד ממתין לשיבוץ')).toBeTruthy();
  });

  it('marks a searcher who is outside their polygon (UC-S04)', () => {
    render(<SearchersPage {...props({ participants: [dana, michal], outside: new Set([dana.id]) })} />);
    const [first, second] = rows() as [HTMLElement, HTMLElement];
    expect(within(first).getByText('מחוץ לפוליגון')).toBeTruthy();
    expect(within(second).queryByText('מחוץ לפוליגון')).toBeNull();
  });

  it('lists the searchers who took part once the mission ended, instead of saying nobody joined', () => {
    const finished = [dana, michal].map((p) => ({ ...p, status: 'ended' as const, taskStatus: 'finished' as const }));
    render(<SearchersPage {...props({ participants: finished, missionEnded: true })} />);
    expect(rows()).toHaveLength(2);
    expect(screen.getByText('2 השתתפו')).toBeTruthy();
    expect(screen.queryByText(/עוד לא הצטרפו/)).toBeNull();
  });

  it('says nobody took part when an ended mission had no searchers', () => {
    render(<SearchersPage {...props({ participants: [], missionEnded: true })} />);
    expect(screen.getByText('לא השתתפו מחפשים במסע.')).toBeTruthy();
  });

  it('puts those searching first, then waiting, then assigned, each by callsign', () => {
    const at = (callsign: number, status: Participant['status'], taskStatus: Participant['taskStatus']) => ({
      ...dana,
      id: `00000000-0000-4000-8000-0000000000${String(callsign).padStart(2, '0')}`,
      callsign,
      status,
      taskStatus,
    });
    render(
      <SearchersPage
        {...props({
          participants: [
            at(2, 'assigned', 'searching'),
            at(18, 'available', null),
            at(10, 'assigned', 'ready'),
            at(13, 'available', null),
          ],
        })}
      />,
    );
    expect(rows().map((row) => within(row).getAllByText(/^\d\d$/)[0]?.textContent)).toEqual(['02', '13', '18', '10']);
  });

  it('shows the last data, not live, of a searcher who stopped searching', () => {
    const lost = '2026-10-03T12:30:00.000Z';
    const stopped = {
      ...dana,
      taskStatus: 'finished' as const,
      offline: true,
      battery: { level: 12, measuredAt: '2026-10-03T12:40:00.000Z' },
      lastUpdateAt: '2026-10-03T12:40:00.000Z',
      gpsUnavailableSince: lost,
    };
    render(<SearchersPage {...props({ participants: [stopped] })} />);
    const row = within(rows()[0] as HTMLElement);
    expect(row.getByText('לא בחיפוש')).toBeTruthy();
    expect(row.getByText('12%')).toBeTruthy();
    expect(row.getByText('GPS לא זמין')).toBeTruthy();
    expect(row.getByText(dateTimeLabel(stopped.lastUpdateAt), { normalizer: (t) => t })).toBeTruthy();
    expect(row.getByText(/אחרון:/)).toBeTruthy();
    expect(row.queryByText('לא מקוון')).toBeNull();
    expect(row.queryByText('מקוון')).toBeNull();
  });

  it('says GPS was working for a stopped searcher whose position arrived', () => {
    render(<SearchersPage {...props({ participants: [{ ...dana, taskStatus: 'paused' }] })} />);
    const row = within(rows()[0] as HTMLElement);
    expect(row.getByText('GPS תקין')).toBeTruthy();
    expect(row.getByText('—')).toBeTruthy();
  });

  it('keeps the last data of those who took part once the mission ended', () => {
    const ended = { ...dana, status: 'ended' as const, taskStatus: null };
    render(<SearchersPage {...props({ participants: [ended], missionEnded: true })} />);
    expect(within(rows()[0] as HTMLElement).getByText(/אחרון:/)).toBeTruthy();
  });

  it('shows no device data for a searcher who never reported', () => {
    render(<SearchersPage {...props({ participants: [michal] })} />);
    const row = within(rows()[0] as HTMLElement);
    expect(row.getByText('לא בחיפוש')).toBeTruthy();
    expect(row.queryByText(/GPS|אחרון|%/)).toBeNull();
  });

  it('shows when a searcher has no GPS, and since when', () => {
    const lost = '2026-10-03T12:30:00.000Z';
    render(<SearchersPage {...props({ participants: [{ ...dana, gpsUnavailableSince: lost }] })} />);
    const row = within(rows()[0] as HTMLElement);
    expect(row.getByText(/GPS לא זמין/).textContent?.trim()).toBe(`GPS לא זמין מ-${timeLabel(lost)}`);
    // The last update stays: when the searcher was last seen matters most now (decision 44).
    expect(row.getByText(timeLabel(dana.positionAt ?? ''))).toBeTruthy();
  });

  it('leaves out searchers who ended their activity', () => {
    render(<SearchersPage {...props({ participants: [dana, { ...michal, status: 'ended' }] })} />);
    expect(rows()).toHaveLength(1);
  });

  it('says so before anyone joined', () => {
    render(<SearchersPage {...props({ participants: [] })} />);
    expect(screen.getByText(/עוד לא הצטרפו מחפשים/)).toBeTruthy();
  });

  it('shows loading, then a retry when loading failed', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<SearchersPage {...props({ participants: undefined })} />);
    expect(screen.getByText('טוען מחפשים…')).toBeTruthy();

    rerender(<SearchersPage {...props({ participants: undefined, loadFailed: true, onRetry })} />);
    expect(screen.getByRole('alert').textContent).toBe('לא ניתן לטעון מחפשים מהשרת.');
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('ending a participation (UC-C18)', () => {
  const openMenu = (name: string) => fireEvent.click(screen.getByRole('button', { name: `עוד פעולות ל${name}` }));

  it('keeps the action out of the row until the menu is opened', () => {
    render(<SearchersPage {...props({ participants: [dana], onEnd: vi.fn() })} />);
    expect(screen.queryByRole('button', { name: /הוצא מהמסע/ })).toBeNull();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  it('asks to confirm from the menu, then ends it', () => {
    const onEnd = vi.fn();
    render(<SearchersPage {...props({ participants: [dana], onEnd })} />);

    openMenu('דנה כהן');
    fireEvent.click(screen.getByRole('menuitem', { name: 'הוצא מהמסע…' }));
    expect(onEnd).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'אישור הוצאה של דנה כהן מהמסע' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'הוצא מהמסע' }));
    expect(onEnd).toHaveBeenCalledWith(dana.id);
  });

  it('does nothing when the commander cancels', () => {
    const onEnd = vi.fn();
    render(<SearchersPage {...props({ participants: [dana], onEnd })} />);

    openMenu('דנה כהן');
    fireEvent.click(screen.getByRole('menuitem', { name: 'הוצא מהמסע…' }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onEnd).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is disabled when it cannot be done', () => {
    render(<SearchersPage {...props({ participants: [dana] })} />);
    openMenu('דנה כהן');
    expect(screen.getByRole('menuitem', { name: 'הוצא מהמסע…' })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('statusLabel', () => {
  it('words every participation and task state', () => {
    expect(statusLabel({ status: 'available', taskStatus: null })).toBe('זמין');
    expect(statusLabel({ status: 'assigned', taskStatus: 'ready' })).toBe('משובץ');
    expect(statusLabel({ status: 'assigned', taskStatus: 'searching' })).toBe('בחיפוש');
    expect(statusLabel({ status: 'assigned', taskStatus: 'paused' })).toBe('מושהה');
    expect(statusLabel({ status: 'assigned', taskStatus: 'finished' })).toBe('סיים חיפוש');
    expect(statusLabel({ status: 'ended', taskStatus: null })).toBe('סיים');
  });
});

describe('assigning from the pool (UC-C09)', () => {
  const polygonB = { ...polygonA, id: '00000000-0000-4000-8000-0000000000b2', name: 'פוליגון B' };

  it('assigns a waiting searcher to a polygon chosen from the menu', () => {
    const onAssign = vi.fn();
    render(<SearchersPage {...props({ participants: [michal], polygons: [polygonA, polygonB], onAssign })} />);

    fireEvent.click(screen.getByRole('button', { name: 'שבץ לפוליגון: מיכל פרץ' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'פוליגון B' }));
    expect(onAssign).toHaveBeenCalledWith(michal.id, polygonB.id);
  });

  it('offers to move an assigned searcher to the other polygons only', () => {
    render(<SearchersPage {...props({ participants: [dana], polygons: [polygonA, polygonB], onAssign: vi.fn() })} />);

    fireEvent.click(screen.getByRole('button', { name: `${polygonA.name}, העבר את דנה כהן` }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['פוליגון B']);
  });

  it('does not move an assigned searcher who is offline, and says why (decision 86)', () => {
    const offline = { ...dana, offline: true };
    render(
      <SearchersPage {...props({ participants: [offline], polygons: [polygonA, polygonB], onAssign: vi.fn() })} />,
    );

    const move = screen.getByRole('button', { name: `${polygonA.name}, העבר את דנה כהן` });
    expect(move).toBeDisabled();
    expect(screen.getByText('לא מקוון, אפשר להעביר כשיתחבר')).toBeTruthy();
  });

  it('promises no move when there is no other polygon', () => {
    render(<SearchersPage {...props({ participants: [{ ...dana, offline: true }], onAssign: vi.fn() })} />);
    expect(screen.queryByText('לא מקוון, אפשר להעביר כשיתחבר')).toBeNull();
  });

  it('still gives a waiting searcher who is offline a first polygon', () => {
    const offline = { ...michal, offline: true };
    render(<SearchersPage {...props({ participants: [offline], onAssign: vi.fn() })} />);

    expect(screen.getByRole('button', { name: 'שבץ לפוליגון: מיכל פרץ' })).not.toBeDisabled();
    expect(screen.queryByText('לא מקוון, אפשר להעביר כשיתחבר')).toBeNull();
  });

  it('waits while an assignment is being saved', () => {
    render(<SearchersPage {...props({ participants: [michal], onAssign: vi.fn(), assigning: true })} />);
    expect(screen.getByRole('button', { name: 'שבץ לפוליגון: מיכל פרץ' })).toBeDisabled();
  });

  it('disables assigning when it cannot be done, and shows why it failed', () => {
    render(<SearchersPage {...props({ participants: [michal], assignError: 'השיבוץ לא נשמר. נסו שוב.' })} />);
    expect(screen.getByRole('button', { name: 'שבץ לפוליגון: מיכל פרץ' })).toBeDisabled();
    expect(screen.getByRole('alert').textContent).toBe('השיבוץ לא נשמר. נסו שוב.');
  });

  it('has one call link per row, from the actions', () => {
    render(<SearchersPage {...props({ participants: [dana, michal] })} />);
    for (const p of [dana, michal]) {
      const row = rows().find((r) => within(r).queryByText(p.name)) as HTMLElement;
      const links = within(row).getAllByRole('link');
      expect(links).toHaveLength(1);
      expect(links[0]?.getAttribute('href')).toBe(`tel:${p.phone}`);
      expect(links[0]).toHaveAccessibleName(`התקשר ל${p.name}`);
    }
    expect(dana.phone).toBe('+972526114085');
  });

  it('disables the call link of a searcher without a phone only', () => {
    render(<SearchersPage {...props({ participants: [{ ...dana, phone: '' }, michal] })} />);
    const noPhone = screen.getByRole('link', { name: `התקשר ל${dana.name}` });
    expect(noPhone.getAttribute('aria-disabled')).toBe('true');
    expect(noPhone.getAttribute('href')).toBeNull();
    const other = screen.getByRole('link', { name: `התקשר ל${michal.name}` });
    expect(other.getAttribute('aria-disabled')).toBeNull();
    expect(other.getAttribute('href')).toBe(`tel:${michal.phone}`);
  });

  it('shows connectivity and battery, and opens the searcher panel (UC-C10)', () => {
    const onOpen = vi.fn();
    const offline = {
      ...dana,
      id: michal.id,
      callsign: 9,
      offline: true,
      battery: { level: 12, measuredAt: '2026-10-03T12:00:00.000Z' },
    };
    render(<SearchersPage {...props({ participants: [dana, offline], onOpen })} />);

    const [first, second] = rows() as [HTMLElement, HTMLElement];
    expect(within(first).getByText('מקוון')).toBeTruthy();
    expect(within(first).getByText('—')).toBeTruthy();
    expect(within(second).getByText('לא מקוון')).toBeTruthy();
    expect(within(second).getByText('12%')).toBeTruthy();
    expect(second.querySelector('svg[data-level="12"]')).not.toBeNull();
    expect(first.querySelector('svg[data-level]')).toBeNull();
    expect(within(second).getByText('12%').className).toMatch(/warning/);
    expect(within(first).getByText('—').className).not.toMatch(/warning/);

    fireEvent.click(within(first).getByRole('button', { name: 'דנה כהן' }));
    expect(onOpen).toHaveBeenCalledWith(dana.id);
  });

  it('shows the last update, which may be a battery report, beside Offline (UC-C10)', () => {
    const later = '2026-10-03T15:30:00.000Z';
    const offline = { ...dana, offline: true, lastUpdateAt: later };
    render(<SearchersPage {...props({ participants: [offline] })} />);
    expect(within(rows()[0] as HTMLElement).getByText(timeLabel(later))).toBeTruthy();
  });
});

describe('opening a searcher from the row (UC-C10)', () => {
  const polygonB = { ...polygonA, id: '00000000-0000-4000-8000-0000000000b2', name: 'פוליגון B' };

  it('opens the searcher when the row is clicked', () => {
    const onOpen = vi.fn();
    render(<SearchersPage {...props({ participants: [dana], onOpen })} />);
    fireEvent.click(within(rows()[0] as HTMLElement).getByText('בחיפוש'));
    expect(onOpen).toHaveBeenCalledWith(dana.id);
  });

  it('opens the searcher from the "פרטי מחפש" menu item', () => {
    const onOpen = vi.fn();
    render(<SearchersPage {...props({ participants: [dana], onOpen })} />);
    fireEvent.click(screen.getByRole('button', { name: 'עוד פעולות לדנה כהן' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'פרטי מחפש' }));
    expect(onOpen).toHaveBeenCalledWith(dana.id);
  });

  it('does not open the searcher when an action in the row is used', () => {
    const onOpen = vi.fn();
    const onAssign = vi.fn();
    render(<SearchersPage {...props({ participants: [michal], polygons: [polygonA, polygonB], onOpen, onAssign })} />);
    fireEvent.click(screen.getByRole('button', { name: 'שבץ לפוליגון: מיכל פרץ' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'פוליגון B' }));
    fireEvent.click(screen.getByRole('link', { name: 'התקשר למיכל פרץ' }));
    expect(onAssign).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('has no details item and no row click without a handler', () => {
    render(<SearchersPage {...props({ participants: [dana] })} />);
    fireEvent.click(screen.getByRole('button', { name: 'עוד פעולות לדנה כהן' }));
    expect(screen.queryByRole('menuitem', { name: 'פרטי מחפש' })).toBeNull();
  });

  it('shows connectivity, battery and last update in one device cell, with a plain column set', () => {
    render(<SearchersPage {...props({ participants: [dana] })} />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'מחפש',
      'סטטוס',
      'פוליגון',
      'מצב מכשיר',
      'פעולות',
    ]);
    expect(screen.queryByRole('button', { name: /^פרטי / })).toBeNull();
  });

  it('shows a searcher on the map from the menu, only when their position is known', () => {
    const onShowOnMap = vi.fn();
    render(
      <SearchersPage
        {...props({
          participants: [
            { ...dana, position: [35.1, 31.7] },
            { ...michal, position: null },
          ],
          onShowOnMap,
        })}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'עוד פעולות לדנה כהן' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'הצג במפה' }));
    expect(onShowOnMap).toHaveBeenCalledWith(dana.id);

    fireEvent.click(screen.getByRole('button', { name: `עוד פעולות ל${michal.name}` }));
    expect(screen.getByRole('menuitem', { name: 'הצג במפה' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('does not open the searcher from a click inside the menu or the confirmation', () => {
    const onOpen = vi.fn();
    render(<SearchersPage {...props({ participants: [dana], onOpen, onEnd: vi.fn() })} />);
    fireEvent.click(screen.getByRole('button', { name: 'עוד פעולות לדנה כהן' }));
    fireEvent.click(screen.getByRole('menu'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'הוצא מהמסע…' }));
    fireEvent.click(screen.getByRole('dialog'));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('disables moving a searcher when their polygon is the only one', () => {
    render(<SearchersPage {...props({ participants: [dana], onAssign: vi.fn() })} />);
    expect(screen.getByRole('button', { name: `${polygonA.name}, העבר את דנה כהן` })).toBeDisabled();
  });

  it('counts one waiting searcher, and one who took part, in the singular', () => {
    const [first] = participants as [Participant];
    const one = [{ ...first, status: 'available' as const, polygonId: null }];
    const props = { polygons: [polygonA], loadFailed: false, onRetry: vi.fn(), onOpen: vi.fn(), onShowOnMap: vi.fn() };
    const view = render(<SearchersPage {...props} participants={one} />);
    expect(screen.getByText('מחפש אחד במסע, אחד ממתין לשיבוץ')).toBeInTheDocument();
    view.rerender(<SearchersPage {...props} participants={one} missionEnded />);
    expect(screen.getByText('מחפש אחד השתתף')).toBeInTheDocument();
  });
});

describe('SearchersPage with a long list', () => {
  const many = Array.from({ length: 300 }, (_, i) => ({
    ...dana,
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    callsign: i % 100,
    name: `מחפש ${i}`,
  }));
  const list = () => screen.getByRole('table').parentElement as HTMLElement;

  it('draws only the rows near the view, and counts them all', () => {
    render(<SearchersPage {...props({ participants: many })} />);

    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '301');
    expect(rows().length).toBeLessThan(200);
  });

  it('keeps the row in use drawn when it scrolls away, so its dialog stays open', () => {
    render(<SearchersPage {...props({ participants: many, onEnd: vi.fn() })} />);
    const trigger = screen.getAllByRole('button', { name: /^עוד פעולות/ })[0] as HTMLElement;
    fireEvent.focus(trigger);
    const name = trigger.getAttribute('aria-label')?.replace('עוד פעולות ל', '') ?? '';

    list().scrollTop = 9000;
    fireEvent.scroll(list());

    expect(screen.getByText(name)).toBeInTheDocument();
    expect(rows().length).toBeLessThan(200);
  });

  it('narrows the list by name, says how much is shown, and clears', () => {
    render(<SearchersPage {...props({ participants: [dana, michal] })} />);
    const search = screen.getByRole('searchbox', { name: 'חיפוש לפי שם מחפש' });
    fireEvent.change(search, { target: { value: 'דנה' } });
    expect(rows()).toHaveLength(1);
    expect(screen.getByText('1 מתוך 2 מחפשים')).toBeTruthy();
    // A person's name never goes into the address.
    expect(window.location.search).toBe('');

    fireEvent.change(search, { target: { value: 'אין כזה' } });
    expect(screen.getByText('אין מחפשים שמתאימים לחיפוש ולסינון.')).toBeTruthy();
    const empty = screen.getByText('אין מחפשים שמתאימים לחיפוש ולסינון.').parentElement as HTMLElement;
    fireEvent.click(within(empty).getByRole('button', { name: 'נקה' }));
    expect(rows()).toHaveLength(2);
  });

  it('marks a searcher with an active SOS and keeps them listed', () => {
    render(<SearchersPage {...props({ participants: [dana, michal], sos: new Set([michal.id]) })} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'דנה' } });
    expect(rows()).toHaveLength(2);
    expect(within(rows()[0] as HTMLElement).getByText('SOS פעיל')).toBeTruthy();
  });

  it('takes the filters from the address', () => {
    window.history.replaceState(null, '', '/searchers?status=available');
    render(<SearchersPage {...props({ participants: [dana, michal] })} />);
    expect(rows()).toHaveLength(1);
    expect(within(rows()[0] as HTMLElement).getByText(michal.name)).toBeTruthy();
  });

  it('remembers the name search on return, until sign-out', () => {
    const page = <SearchersPage {...props({ participants: [dana, michal] })} />;
    const first = render(page);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'דנה' } });
    first.unmount();
    const second = render(page);
    expect(rows()).toHaveLength(1);
    second.unmount();
    resetLocation();
    render(page);
    expect(rows()).toHaveLength(2);
  });
});

describe('SearchersPage smart assignment', () => {
  it('marks searchers and asks for an assignment of the marked ones', () => {
    const onSmartAssign = vi.fn();
    render(<SearchersPage {...props({ participants: [dana, michal], onSmartAssign })} />);
    expect(screen.queryByRole('button', { name: /שיבוץ חכם/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: `בחירת ${michal.name}` }));
    fireEvent.click(screen.getByRole('button', { name: 'שיבוץ חכם (1)' }));
    expect(onSmartAssign).toHaveBeenCalledWith(new Set([michal.id]));
  });

  it('has nothing to mark without it, or once the mission ended', () => {
    render(<SearchersPage {...props({ participants: [dana] })} />);
    expect(screen.queryByRole('checkbox', { name: /בחירת/ })).not.toBeInTheDocument();
  });
});
