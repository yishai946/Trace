import { fireEvent, render, screen, within } from '@testing-library/react';
import type { MissionPolygon } from '@trace/schemas';
import { describe, expect, it, vi } from 'vitest';
import { RowActions, type PolygonRowActions } from '.';
import { polygonA, polygonB } from '../../../mission/fixtures';

const handlers = (overrides: Partial<PolygonRowActions> = {}): PolygonRowActions => ({
  disabled: false,
  onSetStatus: vi.fn(),
  onEditBoundary: vi.fn(),
  onDelete: vi.fn(),
  onDeleteMany: vi.fn(),
  ...overrides,
});

const covered: MissionPolygon = { ...polygonB, coverage: 30 };

describe('RowActions', () => {
  it('shows the actions as labelled icon buttons', () => {
    render(<RowActions polygon={covered} status="unassigned" openTasks={0} actions={handlers()} />);
    const group = screen.getByRole('group', { name: `פעולות על ${covered.name}` });
    expect(
      within(group)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['סמן כהושלם', 'ערוך גבול', 'מחק']);
  });

  it('marks a covered polygon with nobody searching as completed at once', () => {
    const actions = handlers();
    render(<RowActions polygon={covered} status="unassigned" openTasks={0} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
    expect(actions.onSetStatus).toHaveBeenCalledWith(covered, 'completed', false);
  });

  it('asks first when searchers are still searching it, and confirms for them', () => {
    const actions = handlers();
    render(<RowActions polygon={{ ...polygonA, coverage: 50 }} status="active" openTasks={2} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
    expect(actions.onSetStatus).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'אישור סימון כהושלם' });
    expect(dialog.textContent).toContain('יש 2 מחפשים פעילים');
    fireEvent.click(within(dialog).getByRole('button', { name: 'סמן כהושלם ושלח הודעה' }));
    expect(actions.onSetStatus).toHaveBeenCalledWith({ ...polygonA, coverage: 50 }, 'completed', true);
  });

  it('warns when nothing was covered yet, and the cancel closes the question', () => {
    const actions = handlers();
    render(<RowActions polygon={polygonB} status="unassigned" openTasks={0} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'סמן כהושלם' }));
    const dialog = screen.getByRole('dialog', { name: 'אישור סימון כהושלם' });
    expect(dialog.textContent).toContain('הכיסוי הוא 0%');
    fireEvent.click(within(dialog).getByRole('button', { name: 'בטל' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.onSetStatus).not.toHaveBeenCalled();
  });

  it('returns a completed polygon to Active', () => {
    const actions = handlers();
    const done: MissionPolygon = { ...covered, status: 'completed' };
    render(<RowActions polygon={done} status="completed" openTasks={0} actions={actions} />);
    expect(screen.queryByRole('button', { name: 'סמן כהושלם' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'החזר לפעיל' }));
    expect(actions.onSetStatus).toHaveBeenCalledWith(done, 'active', false);
  });

  it('opens the boundary for editing on the map', () => {
    const actions = handlers();
    render(<RowActions polygon={covered} status="unassigned" openTasks={0} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'ערוך גבול' }));
    expect(actions.onEditBoundary).toHaveBeenCalledWith(covered);
  });

  it('deletes only after a confirmation', () => {
    const actions = handlers();
    render(<RowActions polygon={covered} status="unassigned" openTasks={0} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
    expect(actions.onDelete).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'אישור מחיקה' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'מחק פוליגון' }));
    expect(actions.onDelete).toHaveBeenCalledWith(covered);
  });

  it('explains instead of deleting while searchers are assigned to it', () => {
    const actions = handlers();
    render(<RowActions polygon={polygonA} status="active" openTasks={1} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
    const dialog = screen.getByRole('dialog', { name: 'אישור מחיקה' });
    expect(dialog.textContent).toContain('מחיקה חסומה כל עוד יש מחפש פעיל');
    expect(within(dialog).queryByRole('button', { name: 'מחק פוליגון' })).toBeNull();
  });

  it('turns every action off while disabled', () => {
    render(<RowActions polygon={covered} status="unassigned" openTasks={0} actions={handlers({ disabled: true })} />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});
