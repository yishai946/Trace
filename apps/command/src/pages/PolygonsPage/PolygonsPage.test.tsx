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

  it('shows a stored Active polygon with nobody assigned as unassigned', () => {
    render(<PolygonsPage {...props({ polygons: [polygonA], participants: [] })} />);
    expect(within(rows()[0] as HTMLElement).getByText('לא משובץ')).toBeTruthy();
  });

  it('jumps to the polygon on the map', () => {
    const onOpen = vi.fn();
    render(<PolygonsPage {...props({ onOpen })} />);
    fireEvent.click(within(rows()[1] as HTMLElement).getByRole('button', { name: `הצג במפה: ${polygonB.name}` }));
    expect(onOpen).toHaveBeenCalledWith(polygonB);
  });

  it('says when there are no polygons', () => {
    render(<PolygonsPage {...props({ polygons: [] })} />);
    expect(screen.getByText('עוד אין אזורי חיפוש. ציירו פוליגון במפה.')).toBeTruthy();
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

    it('jumps to the polygon on the map', () => {
      const onOpen = vi.fn();
      render(<PolygonsPage {...props({ phone: true, onOpen })} />);
      fireEvent.click(within(cards()[1] as HTMLElement).getByRole('button', { name: `הצג במפה: ${polygonB.name}` }));
      expect(onOpen).toHaveBeenCalledWith(polygonB);
    });

    it('says when there are none, and while loading', () => {
      const { rerender } = render(<PolygonsPage {...props({ phone: true, polygons: [] })} />);
      expect(screen.getByText('עוד אין אזורי חיפוש. ציירו פוליגון במפה.')).toBeTruthy();
      rerender(<PolygonsPage {...props({ phone: true, polygons: undefined })} />);
      expect(screen.getByText('טוען אזורי חיפוש…')).toBeTruthy();
    });
  });
});
