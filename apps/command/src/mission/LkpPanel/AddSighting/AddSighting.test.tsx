import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddSighting } from '.';

const spot: [number, number] = [35.14, 31.77];

/** The last-seen point is older than the "now" of these tests, so a sighting seen now is newer than it. */
const older = {
  observedAt: '2026-12-05T18:00:00.000Z',
  position: { type: 'Point' as const, coordinates: [35.1, 31.7] as [number, number] },
};
/** A last-seen point later than a sighting seen an hour ago. */
const newer = { ...older, observedAt: '2026-12-05T19:00:00.000Z' };

function renderFlow(props: Partial<Parameters<typeof AddSighting>[0]> = {}) {
  const h = { onSubmit: vi.fn(), onCancel: vi.fn(), onEdit: vi.fn() };
  const all = { position: spot, current: older, busy: false, error: null, ...h, ...props };
  const view = render(<AddSighting {...all} />);
  return {
    ...h,
    rerender: (next: Partial<Parameters<typeof AddSighting>[0]>) => view.rerender(<AddSighting {...all} {...next} />),
  };
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'שמור תצפית' }));

// 5 December 2026, 21:34 in Israel.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T19:34:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('AddSighting', () => {
  it('asks for a spot on the map first, with no dialog in the way', () => {
    const h = renderFlow({ position: null });
    expect(screen.getByRole('status').textContent).toContain('לחצו על המפה במקום התצפית');
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'בטל' }));
    expect(h.onCancel).toHaveBeenCalledOnce();
  });

  it('opens the dialog as soon as the spot is chosen', () => {
    const h = renderFlow({ position: null });
    h.rerender({ position: spot });
    expect(screen.getByRole('dialog', { name: 'תצפית חדשה' })).toBeTruthy();
    expect(screen.getByText('31.7700, 35.1400').getAttribute('dir')).toBe('ltr');
  });

  it('has one form with the spot, source, time and description, and no steps', () => {
    renderFlow();
    expect(screen.getByRole('form', { name: 'תצפית חדשה' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'אני' })).toBeTruthy();
    expect(screen.getByText('מתי נראה?')).toBeTruthy();
    expect(screen.getByLabelText('תיאור קצר (לא חובה)')).toBeTruthy();
    expect(screen.queryByText(/שלב/)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('lets the commander pick the spot again until the sighting is saved', () => {
    renderFlow();
    fireEvent.click(screen.getByRole('button', { name: 'שנה מיקום' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה לטופס' }));
    expect(screen.getByRole('dialog', { name: 'תצפית חדשה' })).toBeTruthy();
  });

  it('returns to the dialog when a click on the map gives a new spot', () => {
    const h = renderFlow();
    fireEvent.click(screen.getByRole('button', { name: 'שנה מיקום' }));
    h.rerender({ position: [35.2, 31.8] });
    expect(screen.getByRole('dialog', { name: 'תצפית חדשה' })).toBeTruthy();
    expect(screen.getByText('31.8000, 35.2000')).toBeTruthy();
  });

  it('keeps what was typed while the spot is changed', () => {
    renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }));
    fireEvent.change(screen.getByLabelText('תיאור קצר (לא חובה)'), { target: { value: 'כובע' } });
    fireEvent.click(screen.getByRole('button', { name: 'שנה מיקום' }));
    fireEvent.click(screen.getByRole('button', { name: 'חזרה לטופס' }));
    expect(screen.getByRole('radio', { name: 'עד ראייה' })).toBeChecked();
    expect((screen.getByLabelText('תיאור קצר (לא חובה)') as HTMLTextAreaElement).value).toBe('כובע');
  });

  it('keeps save off until a source is chosen', () => {
    const h = renderFlow();
    expect(screen.getByRole('button', { name: 'שמור תצפית' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    expect(screen.getByRole('button', { name: 'שמור תצפית' }).hasAttribute('disabled')).toBe(false);
    expect(h.onSubmit).not.toHaveBeenCalled();
  });

  it('saves a sighting older than the last-seen point at once, as a sighting only', () => {
    const h = renderFlow({ current: newer });
    fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }));
    fireEvent.click(screen.getByRole('radio', { name: 'לפני שעה' }));
    fireEvent.change(screen.getByLabelText('תיאור קצר (לא חובה)'), { target: { value: ' כובע אפור ' } });
    save();
    expect(screen.queryByRole('dialog', { name: 'הפיכה לנראה לאחרונה' })).toBeNull();
    expect(h.onSubmit).toHaveBeenCalledOnce();
    expect(h.onSubmit.mock.calls[0]).toEqual([
      {
        position: { type: 'Point', coordinates: spot },
        observedAt: '2026-12-05T18:34:00.000Z',
        source: 'witness',
        description: 'כובע אפור',
      },
      false,
    ]);
  });

  it('shows the old and the new point side by side when the sighting is newer, and saves nothing yet', () => {
    const h = renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    save();
    expect(h.onSubmit).not.toHaveBeenCalled();
    const compare = within(screen.getByRole('dialog', { name: 'הפיכה לנראה לאחרונה' }));
    const before = within(compare.getByRole('region', { name: 'נראה לאחרונה כעת' }));
    const after = within(compare.getByRole('region', { name: 'התצפית החדשה' }));
    expect(before.getByText('\u200E05/12/2026, 20:00')).toBeTruthy();
    expect(before.getByText('31.7000, 35.1000')).toBeTruthy();
    expect(after.getByText('\u200E05/12/2026, 21:34')).toBeTruthy();
    expect(after.getByText('31.7700, 35.1400')).toBeTruthy();
  });

  it('makes the sighting the last-seen point when the commander accepts', () => {
    const h = renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    save();
    fireEvent.click(screen.getByRole('button', { name: 'הפוך לנראה לאחרונה' }));
    expect(h.onSubmit).toHaveBeenCalledOnce();
    expect(h.onSubmit.mock.calls[0]?.[1]).toBe(true);
  });

  it('keeps it as a sighting only when the commander declines', () => {
    const h = renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    save();
    fireEvent.click(screen.getByRole('button', { name: 'שמור כתצפית בלבד' }));
    expect(h.onSubmit.mock.calls[0]?.[1]).toBe(false);
  });

  it('goes back from the comparison to the form without saving', () => {
    const h = renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    save();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(screen.queryByRole('dialog', { name: 'הפיכה לנראה לאחרונה' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'תצפית חדשה' })).toBeTruthy();
    expect(h.onSubmit).not.toHaveBeenCalled();
  });

  it('shows a failed save inside the comparison, where the commander is looking', () => {
    renderFlow({ error: 'השינוי לא נשמר. נסו שוב.' });
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    save();
    const compare = within(screen.getByRole('dialog', { name: 'הפיכה לנראה לאחרונה' }));
    expect(compare.getByRole('alert').textContent).toBe('השינוי לא נשמר. נסו שוב.');
  });

  it('says there is no earlier point when the mission has no last-seen point yet', () => {
    renderFlow({ current: null });
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    save();
    expect(screen.getByText('אין נקודה קודמת')).toBeTruthy();
  });

  it('shows "now" by default and the day as DD/MM/YYYY', () => {
    renderFlow({ current: newer });
    expect(screen.getByText('21:34 · 05/12/2026')).toBeTruthy();
  });

  it.each([
    ['עכשיו', '2026-12-05T19:34:00.000Z'],
    ['לפני 5 דק׳', '2026-12-05T19:29:00.000Z'],
    ['לפני 15 דק׳', '2026-12-05T19:19:00.000Z'],
  ])('saves the chip %s at the time it names', (chip, observedAt) => {
    const h = renderFlow({ current: { ...newer, observedAt: '2026-12-06T00:00:00.000Z' } });
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    fireEvent.click(screen.getByRole('radio', { name: chip }));
    save();
    expect(h.onSubmit.mock.calls[0]?.[0]).toMatchObject({ observedAt });
  });

  it('opens the exact date and time entry from its chip', () => {
    renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'זמן מדויק' }));
    expect(screen.getByRole('group', { name: 'זמן התצפית' })).toBeTruthy();
  });

  it('tells the app when a field is edited, so an old error can go', () => {
    const h = renderFlow();
    fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }));
    expect(h.onEdit).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('תיאור קצר (לא חובה)'), { target: { value: 'כובע' } });
    expect(h.onEdit).toHaveBeenCalledTimes(2);
  });

  it('shows why the last save failed, and the close button and cancel both leave', () => {
    const h = renderFlow({ error: 'השינוי לא נשמר. נסו שוב.' });
    expect(screen.getByRole('alert').textContent).toBe('השינוי לא נשמר. נסו שוב.');
    fireEvent.click(screen.getByRole('button', { name: 'בטל' }));
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(h.onCancel).toHaveBeenCalledTimes(2);
  });
});
