import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PolygonInspector } from '.';
import { participants, polygonA, polygonB } from '../fixtures';

const handlers = () => ({
  onClose: vi.fn(),
  onRename: vi.fn(),
  onEditBoundary: vi.fn(),
  onDelete: vi.fn(),
  onSetStatus: vi.fn(),
});

const openRename = () => {
  fireEvent.click(screen.getByRole('button', { description: 'שנה את השם' }));
  return screen.getByLabelText('שם הפוליגון');
};

describe('PolygonInspector', () => {
  it('shows the polygon, its status and assigned callsigns', () => {
    render(
      <PolygonInspector
        polygon={polygonA}
        assigned={[participants[0]!]}
        canEdit
        busy={false}
        error={null}
        {...handlers()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'ואדי צפוני' })).toBeTruthy();
    expect(screen.getByText('פעיל, מחפש אחד')).toBeTruthy();
    expect(screen.getByText('טרם חושב')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'מחפשים (1)' }));
    expect(screen.getByText('04')).toBeTruthy();
  });

  it('shows the first and current probability and the density when there is a probability map (UC-C25)', () => {
    const priority = { initial: 0.12, current: 0.08, density: 0.04 };
    render(
      <PolygonInspector
        polygon={polygonA}
        assigned={[]}
        canEdit
        busy={false}
        error={null}
        priority={priority}
        {...handlers()}
      />,
    );
    expect(screen.getByText('הסתברות התחלתית (POA)').nextSibling).toHaveTextContent('12%');
    expect(screen.getByText('הסתברות עכשיו (POA)').nextSibling).toHaveTextContent('8%');
    expect(screen.getByText('צפיפות').nextSibling).toHaveTextContent('4% לקמ״ר');
  });

  it('shows the section of suited searchers under the facts when it is given (UC-C26)', () => {
    render(
      <PolygonInspector
        polygon={polygonA}
        assigned={[]}
        canEdit
        busy={false}
        error={null}
        suited={<p>מחפשים מתאימים לכאן</p>}
        {...handlers()}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'מחפשים (0)' }));
    expect(screen.getByText('אין מחפשים באזור.')).toBeTruthy();
    expect(screen.getByText('מחפשים מתאימים לכאן')).toBeTruthy();
  });

  it('shows no probability rows without a probability map', () => {
    render(<PolygonInspector polygon={polygonA} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
    expect(screen.queryByText('הסתברות עכשיו (POA)')).toBeNull();
  });

  it('blocks deleting while a searcher is assigned (UC-C06)', () => {
    render(<PolygonInspector polygon={polygonA} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
    expect(screen.getByRole('button', { name: 'מחק' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/מחיקה חסומה/)).toBeTruthy();
    expect(screen.getByText(/היסטוריית כיסוי ודיווחים נשמרת/)).toBeTruthy();
  });

  it('describes the disabled delete button by the reason it is blocked', () => {
    render(<PolygonInspector polygon={polygonA} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
    const button = screen.getByRole('button', { name: 'מחק' });
    expect(button).toHaveAccessibleDescription(/מחיקה חסומה כל עוד יש מחפש פעיל/);
  });

  it('scrolls an error into view, since the panel can be taller than the window', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error="שגיאה" {...handlers()} />);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  it('moves focus into the panel when it opens', () => {
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
    expect(document.activeElement).toBe(screen.getByRole('region', { name: polygonB.name }));
  });

  it('moves focus into the delete confirmation and back to the trigger when it is cancelled', () => {
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
    fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'בטל' }));
    fireEvent.click(screen.getByRole('button', { name: 'בטל' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'מחק' }));
  });

  it('asks for confirmation before deleting', () => {
    const h = handlers();
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...h} />);
    fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
    expect(screen.getByText(/היסטוריית כיסוי ודיווחים נשמרת/)).toBeTruthy();
    expect(h.onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'מחק פוליגון' }));
    expect(h.onDelete).toHaveBeenCalledOnce();
  });

  it('saves a changed name on Enter', () => {
    const h = handlers();
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...h} />);
    const input = openRename();
    fireEvent.change(input, { target: { value: 'חורשה' } });
    // The press is used up: it must not reach the name button that takes the focus back.
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
    expect(h.onRename).toHaveBeenCalledWith('חורשה');
    expect(document.activeElement).toBe(screen.getByRole('button', { description: 'שנה את השם' }));
  });

  it('confirms the saved name once the polygon carries it, and follows a name changed elsewhere', () => {
    const h = handlers();
    const props = { assigned: [], canEdit: true, busy: false, error: null, ...h };
    const { rerender } = render(<PolygonInspector polygon={polygonB} {...props} />);
    expect(screen.queryByText('נשמר')).toBeNull();
    const input = openRename();
    fireEvent.change(input, { target: { value: 'חורשה' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    rerender(<PolygonInspector polygon={polygonB} {...props} busy />);
    // The typed name stands while the request is on its way.
    expect(screen.getByRole('heading', { name: 'חורשה' })).toBeTruthy();
    rerender(<PolygonInspector polygon={{ ...polygonB, name: 'חורשה' }} {...props} />);
    expect(screen.getByRole('status').textContent).toBe('נשמר');
    rerender(<PolygonInspector polygon={{ ...polygonB, name: 'גבעה' }} {...props} />);
    expect(screen.getByRole('heading', { name: 'גבעה' })).toBeTruthy();
    expect(screen.queryByText('נשמר')).toBeNull();
  });

  it('saves on leaving the field, and keeps the saved name while another request runs', () => {
    const h = handlers();
    const props = { assigned: [], canEdit: true, busy: false, error: null, ...h };
    const { rerender } = render(<PolygonInspector polygon={polygonB} {...props} />);
    const input = openRename();
    fireEvent.change(input, { target: { value: 'חורשה' } });
    fireEvent.blur(input);
    expect(h.onRename).toHaveBeenCalledWith('חורשה');
    rerender(<PolygonInspector polygon={{ ...polygonB, name: 'גבעה' }} {...props} />);
    rerender(<PolygonInspector polygon={{ ...polygonB, name: 'גבעה' }} {...props} busy />);
    expect(screen.getByRole('heading', { name: 'גבעה' })).toBeTruthy();
  });

  it('keeps the current name when the field is left blank', () => {
    const h = handlers();
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...h} />);
    const input = openRename();
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(h.onRename).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: polygonB.name })).toBeTruthy();
  });

  it('drops the typed name and closes the field on Escape, without reaching the panel', () => {
    const h = handlers();
    render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...h} />);
    expect(screen.getByRole('heading', { name: polygonB.name })).toBeTruthy();
    const input = openRename();
    fireEvent.change(input, { target: { value: 'חורשה' } });
    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(false);
    expect(h.onRename).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('שם הפוליגון')).toBeNull();
  });

  it('is read-only when the mission is not active', () => {
    render(
      <PolygonInspector polygon={polygonB} assigned={[]} canEdit={false} busy={false} error={null} {...handlers()} />,
    );
    expect(screen.queryByRole('button', { name: 'ערוך גבול' })).toBeNull();
    expect(screen.getByRole('heading', { name: polygonB.name })).toBeTruthy();
    expect(screen.queryByRole('button', { description: 'שנה את השם' })).toBeNull();
    expect(screen.queryByLabelText('שם הפוליגון')).toBeNull();
  });

  it('shows a row of three icon buttons named by their tooltip, and none when read-only', () => {
    const { rerender } = render(
      <PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...handlers()} />,
    );
    for (const name of ['סמן כהושלם', 'ערוך גבול', 'מחק']) expect(screen.getByRole('button', { name })).toBeTruthy();
    rerender(
      <PolygonInspector polygon={polygonB} assigned={[]} canEdit={false} busy={false} error={null} {...handlers()} />,
    );
    for (const name of ['סמן כהושלם', 'ערוך גבול', 'מחק']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('shows the display status: a stored Active polygon with nobody assigned is unassigned', () => {
    const stale = { ...polygonA, status: 'active' as const };
    render(<PolygonInspector polygon={stale} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
    expect(screen.getByText('לא משובץ, 0 מחפשים')).toBeTruthy();
  });

  it('shows the last error', () => {
    render(
      <PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error="אין חיבור" {...handlers()} />,
    );
    expect(screen.getByRole('alert').textContent).toBe('אין חיבור');
  });

  describe('status (UC-C07)', () => {
    it('completes a polygon without active searchers at once', () => {
      const h = handlers();
      render(
        <PolygonInspector
          polygon={{ ...polygonB, coverage: 40 }}
          assigned={[]}
          canEdit
          busy={false}
          error={null}
          {...h}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      expect(h.onSetStatus).toHaveBeenCalledWith('completed', false);
    });

    it('warns before completing a polygon with 0% coverage, and completes only after confirming', () => {
      const h = handlers();
      render(
        <PolygonInspector
          polygon={{ ...polygonB, coverage: 0 }}
          assigned={[]}
          canEdit
          busy={false}
          error={null}
          {...h}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      expect(h.onSetStatus).not.toHaveBeenCalled();
      expect(screen.getByText(/הכיסוי הוא 0%/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם בכל זאת' }));
      expect(h.onSetStatus).toHaveBeenCalledWith('completed', false);
    });

    it('warns when coverage was not calculated yet, as the map shows it as 0%', () => {
      const h = handlers();
      render(<PolygonInspector polygon={polygonB} assigned={[]} canEdit busy={false} error={null} {...h} />);
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      expect(h.onSetStatus).not.toHaveBeenCalled();
      expect(screen.getByText(/הכיסוי הוא 0%/)).toBeTruthy();
    });

    it('warns and asks for confirmation when searchers are active', () => {
      const h = handlers();
      const searcher = { ...participants[0]!, taskStatus: 'searching' as const };
      render(<PolygonInspector polygon={polygonA} assigned={[searcher]} canEdit busy={false} error={null} {...h} />);
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      expect(h.onSetStatus).not.toHaveBeenCalled();
      expect(screen.getByText(/יש מחפש פעיל אחד/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'בטל' }));
      expect(screen.getByRole('button', { name: 'סמן כהושלם' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם ושלח הודעה' }));
      expect(h.onSetStatus).toHaveBeenCalledWith('completed', true);
    });

    it('moves focus into the confirmation and cancels it with Escape, returning focus to the trigger', () => {
      const searcher = { ...participants[0]!, taskStatus: 'searching' as const };
      render(
        <PolygonInspector polygon={polygonA} assigned={[searcher]} canEdit busy={false} error={null} {...handlers()} />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      const group = screen.getByRole('group', { name: 'אישור סימון כהושלם' });
      expect(group.contains(document.activeElement)).toBe(true);
      fireEvent.keyDown(group, { key: 'Escape' });
      expect(screen.queryByRole('group', { name: 'אישור סימון כהושלם' })).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'סמן כהושלם' }));
    });

    it('does not warn for a searcher whose task already finished', () => {
      const h = handlers();
      const done = { ...participants[0]!, taskStatus: 'finished' as const };
      render(
        <PolygonInspector
          polygon={{ ...polygonA, coverage: 40 }}
          assigned={[done]}
          canEdit
          busy={false}
          error={null}
          {...h}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
      expect(h.onSetStatus).toHaveBeenCalledWith('completed', false);
    });

    it('returns a Completed polygon to Active', () => {
      const h = handlers();
      const completed = { ...polygonB, status: 'completed' as const };
      render(<PolygonInspector polygon={completed} assigned={[]} canEdit busy={false} error={null} {...h} />);
      expect(screen.getByText('הושלם, 0 מחפשים')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'סמן כהושלם' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'החזר לפעיל' }));
      expect(h.onSetStatus).toHaveBeenCalledWith('active', false);
    });

    it('offers to restart the finished searchers when returning to Active', () => {
      const h = handlers();
      const completed = { ...polygonB, status: 'completed' as const };
      const done = { ...participants[0]!, taskStatus: 'finished' as const };
      render(<PolygonInspector polygon={completed} assigned={[done]} canEdit busy={false} error={null} {...h} />);
      fireEvent.click(screen.getByRole('button', { name: 'החזר לפעיל והפעל מחדש משימה של מחפש אחד' }));
      expect(h.onSetStatus).toHaveBeenCalledWith('active', false, true);
    });

    it('offers no restart when no searcher has a finished task', () => {
      const completed = { ...polygonB, status: 'completed' as const };
      render(<PolygonInspector polygon={completed} assigned={[]} canEdit busy={false} error={null} {...handlers()} />);
      expect(screen.queryByRole('button', { name: /הפעל מחדש/ })).toBeNull();
    });

    it('offers no status change when the mission is not active', () => {
      render(
        <PolygonInspector polygon={polygonB} assigned={[]} canEdit={false} busy={false} error={null} {...handlers()} />,
      );
      expect(screen.queryByRole('button', { name: 'סמן כהושלם' })).toBeNull();
    });
  });
});
