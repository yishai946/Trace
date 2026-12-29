import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PolygonsPage, type PolygonsPageProps } from '.';
import { participants, polygonA, polygonB } from '../../mission/fixtures';

const props = (overrides: Partial<PolygonsPageProps> = {}): PolygonsPageProps => ({
  polygons: [polygonA, polygonB],
  participants,
  loadFailed: false,
  onRetry: vi.fn(),
  onOpen: vi.fn(),
  ...overrides,
});
const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);

describe('PolygonsPage', () => {
  it('lists each polygon with status, coverage, who is searching now and who is assigned', () => {
    render(<PolygonsPage {...props({ polygons: [{ ...polygonA, coverage: 40.4 }, polygonB] })} />);
    const [active, idle] = rows() as [HTMLElement, HTMLElement];
    expect(within(active).getByText(polygonA.name)).toBeTruthy();
    expect(within(active).getByText('פעיל')).toBeTruthy();
    expect(within(active).getByText('40%')).toBeTruthy();
    expect(within(active).getByRole('progressbar', { name: `כיסוי ${polygonA.name}` })).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
    expect(within(active).getAllByText('04')).toHaveLength(2);
    expect(within(idle).getByText('לא משובץ')).toBeTruthy();
    expect(within(idle).getByText('טרם חושב')).toBeTruthy();
    expect(within(idle).getByText('אין משובצים')).toBeTruthy();
    expect(within(idle).getByText('—')).toBeTruthy();
  });

  describe('with a probability map (UC-C25)', () => {
    const priorities = new Map([
      [polygonA.id, { initial: 0.3, current: 0.2, density: 0.5 }],
      [polygonB.id, { initial: 0.4, current: 0.4, density: 0.1 }],
    ]);
    const names = () => rows().map((row) => within(row).getAllByRole('button')[0]?.textContent);

    it('shows the POA and the density of each polygon, and explains behind an "i" that they can pass 100%', () => {
      render(<PolygonsPage {...props({ priorities })} />);
      const [first] = rows() as [HTMLElement];
      expect(within(first).getByText('20%')).toBeTruthy();
      expect(within(first).getByText('50% לקמ״ר')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'מה זו הסתברות (POA)?' }));
      expect(screen.getByRole('tooltip').textContent).toContain('הסכום יכול לעבור 100%');
    });

    const sortBy = (option: string) => {
      fireEvent.click(screen.getByRole('button', { name: /מיון לפי/ }));
      fireEvent.click(screen.getByRole('option', { name: option }));
    };

    it('sorts by probability or density, highest first, and turns the order around', () => {
      render(<PolygonsPage {...props({ priorities })} />);
      sortBy('הסתברות');
      expect(names()).toEqual([polygonB.name, polygonA.name]);
      fireEvent.click(screen.getByRole('button', { name: 'סדר יורד' }));
      expect(names()).toEqual([polygonA.name, polygonB.name]);
      sortBy('צפיפות');
      expect(names()).toEqual([polygonA.name, polygonB.name]);
    });

    it('shows no probability columns or sort without a map', () => {
      render(<PolygonsPage {...props()} />);
      expect(screen.queryByText('הסתברות (POA)')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /מיון לפי/ }));
      expect(screen.queryByRole('option', { name: 'הסתברות' })).toBeNull();
    });
  });

  describe('search and filters', () => {
    const actions = () => ({
      disabled: false,
      onSetStatus: vi.fn(),
      onEditBoundary: vi.fn(),
      onDelete: vi.fn(),
      onDeleteMany: vi.fn(),
    });

    it('deletes only the marked areas that are still listed', () => {
      const rowActions = actions();
      render(<PolygonsPage {...props({ actions: rowActions })} />);
      fireEvent.click(within(screen.getByRole('table')).getAllByRole('checkbox')[0] as HTMLElement);
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: polygonB.name } });
      fireEvent.click(screen.getByRole('button', { name: 'מחק את הנבחרים' }));
      fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
      expect(rowActions.onDeleteMany).toHaveBeenCalledWith([polygonB.id]);
    });

    it('sorts by name both ways', () => {
      render(<PolygonsPage {...props()} />);
      const names = () => rows().map((row) => within(row).getAllByRole('button')[0]?.textContent);
      fireEvent.click(screen.getByRole('button', { name: /מיון לפי/ }));
      fireEvent.click(screen.getByRole('option', { name: 'שם' }));
      const ascending = names();
      fireEvent.click(screen.getByRole('button', { name: 'סדר עולה' }));
      expect(names()).toEqual([...ascending].reverse());
    });

    it('narrows by a range thumb, and closes on Escape', () => {
      render(<PolygonsPage {...props()} />);
      fireEvent.click(screen.getByRole('button', { name: 'סינון' }));
      const sidebar = screen.getByRole('complementary', { name: 'סינון אזורים' });
      const assigned = within(sidebar).getByRole('group', { name: 'משובצים' });
      const [from] = within(assigned).getAllByRole('slider') as [HTMLElement];
      fireEvent.change(from, { target: { value: '1' } });
      expect(rows()).toHaveLength(1);
      fireEvent.keyDown(sidebar, { key: 'Escape' });
      expect(sidebar.getAttribute('data-open')).toBeNull();
    });
    it('searches by name, says how many of the areas are shown and when none are', () => {
      render(<PolygonsPage {...props()} />);
      const search = screen.getByRole('searchbox', { name: 'חיפוש לפי שם אזור' });
      fireEvent.change(search, { target: { value: polygonB.name } });
      expect(rows()).toHaveLength(1);
      expect(screen.getByText('1 מתוך 2 אזורים')).toBeTruthy();
      fireEvent.change(search, { target: { value: 'אין כזה' } });
      expect(screen.getByText('אין אזורים שמתאימים לחיפוש ולסינון.')).toBeTruthy();
    });

    it('filters from the sidebar at once, keeps the funnel marked once closed, and clears', () => {
      render(<PolygonsPage {...props()} />);
      expect(screen.queryByRole('complementary', { name: 'סינון אזורים' })?.getAttribute('data-open')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'סינון' }));
      const sidebar = screen.getByRole('complementary', { name: 'סינון אזורים' });
      fireEvent.click(within(sidebar).getByRole('button', { name: /סטטוס/ }));
      fireEvent.click(screen.getByRole('option', { name: 'לא משובץ' }));
      expect(rows()).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: 'סגור סינון' }));
      expect(screen.getByRole('button', { name: 'סינון (1 פעילים)' })).toHaveAttribute('data-filtered');
      fireEvent.click(screen.getByRole('button', { name: 'סינון (1 פעילים)' }));
      fireEvent.click(screen.getByRole('button', { name: 'נקה' }));
      expect(rows()).toHaveLength(2);
    });
  });

  it('counts the polygons with a correct plural', () => {
    const { unmount } = render(<PolygonsPage {...props({ polygons: [polygonA] })} />);
    expect(screen.getByText('אזור אחד')).toBeTruthy();
    unmount();
    render(<PolygonsPage {...props({ polygons: [polygonA, polygonB] })} />);
    expect(screen.getByText('2 אזורים')).toBeTruthy();
  });

  it('shows a stored Active polygon with nobody assigned as unassigned', () => {
    render(<PolygonsPage {...props({ polygons: [polygonA], participants: [] })} />);
    expect(within(rows()[0] as HTMLElement).getByText('לא משובץ')).toBeTruthy();
  });

  it('opens the polygon on the map from a click on its row or its name, with no "show on map" button', () => {
    const onOpen = vi.fn();
    render(<PolygonsPage {...props({ onOpen })} />);
    expect(screen.queryByRole('button', { name: /הצג במפה/ })).toBeNull();
    fireEvent.click(within(rows()[1] as HTMLElement).getByText('אין משובצים'));
    expect(onOpen).toHaveBeenCalledWith(polygonB);
    fireEvent.click(within(rows()[0] as HTMLElement).getByRole('button', { name: polygonA.name }));
    expect(onOpen).toHaveBeenLastCalledWith(polygonA);
  });

  describe('actions on each area', () => {
    const actions = () => ({
      disabled: false,
      onSetStatus: vi.fn(),
      onEditBoundary: vi.fn(),
      onDelete: vi.fn(),
      onDeleteMany: vi.fn(),
    });

    it('puts the actions in every row as icon buttons that do not open the map', () => {
      const onOpen = vi.fn();
      const handlers = actions();
      render(<PolygonsPage {...props({ onOpen, actions: handlers })} />);
      expect(screen.getByRole('columnheader', { name: 'פעולות' })).toBeTruthy();
      for (const row of rows()) {
        expect(within(row).getByRole('button', { name: 'ערוך גבול' })).toBeTruthy();
        expect(within(row).getByRole('button', { name: 'מחק' })).toBeTruthy();
      }
      fireEvent.click(within(rows()[1] as HTMLElement).getByRole('button', { name: 'ערוך גבול' }));
      expect(handlers.onEditBoundary).toHaveBeenCalledWith(polygonB);
      expect(onOpen).not.toHaveBeenCalled();
    });

    it('has no actions column once the polygons can no longer change', () => {
      render(<PolygonsPage {...props()} />);
      expect(screen.queryByRole('columnheader', { name: 'פעולות' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'מחק' })).toBeNull();
    });

    it('puts the actions on each phone card too', () => {
      render(<PolygonsPage {...props({ phone: true, actions: actions() })} />);
      expect(screen.getAllByRole('group', { name: /^פעולות על / })).toHaveLength(2);
    });

    it('shows why an action failed', () => {
      render(<PolygonsPage {...props({ actions: actions(), actionError: 'לא ניתן למחוק את הפוליגון.' })} />);
      expect(screen.getByRole('alert').textContent).toBe('לא ניתן למחוק את הפוליגון.');
    });
  });

  describe('many assigned searchers', () => {
    const many = Array.from({ length: 300 }, (_, i) => ({
      ...participants[0]!,
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      name: `מחפש ${i + 1}`,
      callsign: (i % 99) + 1,
    }));

    it('shows a count and a searchable, shortened list instead of every chip', () => {
      const onOpen = vi.fn();
      render(<PolygonsPage {...props({ polygons: [polygonA], participants: many, onOpen })} />);
      const row = within(rows()[0] as HTMLElement);
      expect(row.queryAllByRole('listitem')).toHaveLength(0);
      fireEvent.click(row.getByRole('button', { name: /300 משובצים ב/ }));
      expect(onOpen).not.toHaveBeenCalled();

      const list = screen.getByRole('list', { name: `משובצים ב${polygonA.name}` });
      expect(within(list).getAllByRole('listitem').length).toBeLessThanOrEqual(50);
      expect(screen.getByText(/ועוד 250/)).toBeTruthy();

      fireEvent.change(screen.getByRole('searchbox', { name: 'חיפוש משובצים' }), { target: { value: 'מחפש 207' } });
      expect(within(list).getAllByRole('listitem')).toHaveLength(1);
      expect(within(list).getByText('מחפש 207')).toBeTruthy();
    });

    it('keeps chips up to six, and counts searching ones in their own words', () => {
      const six = many.slice(0, 6);
      const { rerender } = render(<PolygonsPage {...props({ polygons: [polygonA], participants: six })} />);
      expect(within(rows()[0] as HTMLElement).queryByRole('button', { name: /משובצים ב/ })).toBeNull();
      rerender(<PolygonsPage {...props({ polygons: [polygonA], participants: many.slice(0, 7) })} />);
      expect(within(rows()[0] as HTMLElement).getByRole('button', { name: /7 משובצים ב/ })).toBeTruthy();
      expect(within(rows()[0] as HTMLElement).getByRole('button', { name: /7 מחפשים עכשיו ב/ }).textContent).toBe(
        '7 מחפשים',
      );
    });

    it('does not open the polygon from a click inside the list', () => {
      const onOpen = vi.fn();
      render(<PolygonsPage {...props({ polygons: [polygonA], participants: many, onOpen })} />);
      fireEvent.click(within(rows()[0] as HTMLElement).getByRole('button', { name: /300 משובצים ב/ }));
      fireEvent.click(screen.getByText('מחפש 1'));
      fireEvent.click(screen.getByRole('searchbox', { name: 'חיפוש משובצים' }));
      expect(onOpen).not.toHaveBeenCalled();
    });

    it('says so when nobody matches', () => {
      render(<PolygonsPage {...props({ polygons: [polygonA], participants: many })} />);
      fireEvent.click(within(rows()[0] as HTMLElement).getByRole('button', { name: /300 משובצים ב/ }));
      fireEvent.change(screen.getByRole('searchbox', { name: 'חיפוש משובצים' }), { target: { value: 'אין כזה' } });
      expect(screen.getByText('לא נמצאו משובצים')).toBeTruthy();
    });
  });

  it('says when there are no polygons', () => {
    render(<PolygonsPage {...props({ polygons: [] })} />);
    expect(screen.getByText('אין אזורי חיפוש.')).toBeTruthy();
  });

  it('says it is loading, and fails with a retry that reloads', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<PolygonsPage {...props({ polygons: undefined })} />);
    expect(screen.getByText('טוען אזורי חיפוש…')).toBeTruthy();
    rerender(<PolygonsPage {...props({ polygons: undefined, loadFailed: true, onRetry })} />);
    expect(screen.getByRole('alert').textContent).toBe('לא ניתן לטעון אזורי חיפוש מהשרת.');
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('waits for the searchers too, since who is assigned decides the status', () => {
    render(<PolygonsPage {...props({ participants: undefined })} />);
    expect(screen.getByText('טוען אזורי חיפוש…')).toBeTruthy();
  });

  describe('on the phone', () => {
    // The callsign chips are list items too, so take only the cards.
    const cards = () => Array.from(screen.getByRole('list', { name: 'רשימת אזורי חיפוש' }).children);

    it('lists each polygon as a card, not a table, with status, coverage and who is assigned', () => {
      render(<PolygonsPage {...props({ phone: true, polygons: [{ ...polygonA, coverage: 40.4 }, polygonB] })} />);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      const [active, idle] = cards() as [HTMLElement, HTMLElement];
      expect(within(active).getByText(polygonA.name)).toBeTruthy();
      expect(within(active).getByText('פעיל')).toBeTruthy();
      expect(within(active).getByRole('progressbar', { name: `כיסוי ${polygonA.name}` })).toHaveAttribute(
        'aria-valuenow',
        '40',
      );
      expect(within(active).getAllByText('04')).toHaveLength(2);
      expect(within(idle).getByText('לא משובץ')).toBeTruthy();
      expect(within(idle).getByText('טרם חושב')).toBeTruthy();
      expect(within(idle).getByText('אין משובצים')).toBeTruthy();
    });

    it('opens the polygon on the map from a tap on its card, with no "show on map" button', () => {
      const onOpen = vi.fn();
      render(<PolygonsPage {...props({ phone: true, onOpen })} />);
      expect(screen.queryByRole('button', { name: /הצג במפה/ })).toBeNull();
      fireEvent.click(within(cards()[1] as HTMLElement).getByText('אין משובצים'));
      expect(onOpen).toHaveBeenCalledWith(polygonB);
      fireEvent.click(within(cards()[0] as HTMLElement).getByRole('button', { name: polygonA.name }));
      expect(onOpen).toHaveBeenLastCalledWith(polygonA);
    });

    it('says when there are none, and while loading', () => {
      const { rerender } = render(<PolygonsPage {...props({ phone: true, polygons: [] })} />);
      expect(screen.getByText('אין אזורי חיפוש.')).toBeTruthy();
      rerender(<PolygonsPage {...props({ phone: true, polygons: undefined })} />);
      expect(screen.getByText('טוען אזורי חיפוש…')).toBeTruthy();
    });
  });

  describe('deleting several areas', () => {
    const actions = () => ({
      disabled: false,
      onSetStatus: vi.fn(),
      onEditBoundary: vi.fn(),
      onDelete: vi.fn(),
      onDeleteMany: vi.fn(),
    });
    const confirm = () => {
      fireEvent.click(screen.getByRole('button', { name: 'מחק את הנבחרים' }));
      return screen.getByRole('dialog', { name: 'אישור מחיקה' });
    };

    it('deletes every marked area after one confirmation, saying which ones stay', () => {
      const given = actions();
      const onOpen = vi.fn();
      render(<PolygonsPage {...props({ actions: given, onOpen })} />);
      expect(screen.queryByRole('button', { name: 'מחק את הנבחרים' })).toBeNull();
      fireEvent.click(screen.getByRole('checkbox', { name: 'סימון כל האזורים' }));
      expect(screen.getByText('2 נבחרו')).toBeTruthy();
      const dialog = confirm();
      expect(dialog.textContent).toContain('אזור אחד עם מחפשים פעילים');
      fireEvent.click(within(dialog).getByRole('button', { name: 'מחק' }));
      expect(given.onDeleteMany).toHaveBeenCalledWith([polygonB.id]);
      expect(onOpen).not.toHaveBeenCalled();
    });

    it('marks one area from its box, without opening it', () => {
      const onOpen = vi.fn();
      render(<PolygonsPage {...props({ actions: actions(), onOpen, phone: true })} />);
      fireEvent.click(screen.getByRole('checkbox', { name: `בחירת ${polygonB.name}` }));
      expect(screen.getByText('נבחר אחד')).toBeTruthy();
      expect(onOpen).not.toHaveBeenCalled();
    });

    it('explains instead of deleting when every marked area has active searchers', () => {
      render(<PolygonsPage {...props({ actions: actions() })} />);
      fireEvent.click(screen.getByRole('checkbox', { name: `בחירת ${polygonA.name}` }));
      const dialog = confirm();
      expect(within(dialog).queryByRole('button', { name: 'מחק' })).toBeNull();
    });

    it('offers no marks once the areas can no longer change', () => {
      render(<PolygonsPage {...props()} />);
      expect(screen.queryByRole('checkbox')).toBeNull();
    });
  });
});

describe('PolygonsPage with many areas', () => {
  const many = Array.from({ length: 300 }, (_, i) => ({
    ...polygonB,
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    name: `אזור ${i + 1}`,
  }));
  const actions = {
    disabled: false,
    onSetStatus: vi.fn(),
    onEditBoundary: vi.fn(),
    onDelete: vi.fn(),
    onDeleteMany: vi.fn(),
  };

  it('draws only the rows near the view, and counts them all', () => {
    render(<PolygonsPage {...props({ polygons: many })} />);

    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '301');
    expect(rows().length).toBeLessThan(200);
  });

  const list = () => screen.getByRole('table').parentElement as HTMLElement;
  const scrollDown = () => {
    list().scrollTop = 300 * 40;
    fireEvent.scroll(list());
  };

  it('reaches the last area by scrolling', () => {
    render(<PolygonsPage {...props({ polygons: many })} />);
    scrollDown();
    expect(rows().at(-1)).toHaveAttribute('aria-rowindex', '301');
    expect(screen.getByText('300 אזורים')).toBeInTheDocument();
  });

  it('searches the whole list, and goes back to the top', () => {
    render(<PolygonsPage {...props({ polygons: many })} />);
    scrollDown();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'אזור 30' } });

    expect(list().scrollTop).toBe(0);
    expect(rows().map((row) => row.textContent)).toEqual([
      expect.stringContaining('אזור 30'),
      expect.stringContaining('אזור 300'),
    ]);
  });

  it('marks and deletes every listed area, drawn or not', () => {
    const onDeleteMany = vi.fn();
    render(<PolygonsPage {...props({ polygons: many, actions: { ...actions, onDeleteMany } })} />);

    fireEvent.click(screen.getByRole('checkbox', { name: /כל/ }));
    fireEvent.click(screen.getByRole('button', { name: 'מחק את הנבחרים' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^מחק/ }));

    expect(onDeleteMany.mock.calls[0]?.[0]).toHaveLength(300);
  });

  it('on the phone draws only the cards near the view, each with its place in the list', () => {
    render(<PolygonsPage {...props({ polygons: many, phone: true })} />);

    const list = screen.getByRole('list', { name: 'רשימת אזורי חיפוש' });
    const [first] = within(list).getAllByRole('listitem');
    expect(first).toHaveAttribute('aria-setsize', '300');
    expect(first).toHaveAttribute('aria-posinset', '1');
    expect(within(list).getAllByRole('listitem').length).toBeLessThan(200);
  });
});
