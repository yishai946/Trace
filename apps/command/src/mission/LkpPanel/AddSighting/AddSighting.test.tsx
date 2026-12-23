import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddSighting } from '.';

const spot: [number, number] = [35.14, 31.77];

function renderFlow(props: Partial<Parameters<typeof AddSighting>[0]> = {}) {
  const h = { onSubmit: vi.fn(), onCancel: vi.fn(), onEdit: vi.fn(), onClose: vi.fn() };
  render(<AddSighting position={null} busy={false} error={null} {...h} {...props} />);
  return h;
}

const next = () => fireEvent.click(screen.getByRole('button', { name: 'המשך' }));

// 5 December 2026, 21:34 in Israel.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T19:34:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('AddSighting', () => {
  it('starts on the location step and asks for a spot on the map', () => {
    renderFlow();
    expect(screen.getByRole('form', { name: 'תצפית חדשה' })).toBeTruthy();
    expect(screen.getByText('שלב 1 מתוך 2 · מיקום')).toBeTruthy();
    expect(screen.getByText('לחצו על המפה במקום התצפית')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'המשך' }).hasAttribute('disabled')).toBe(true);
  });

  it('shows the chosen coordinates left to right and lets the commander continue', () => {
    renderFlow({ position: spot });
    expect(screen.getByText('31.7700, 35.1400').getAttribute('dir')).toBe('ltr');
    expect(screen.getByText('המיקום נבחר')).toBeTruthy();
    next();
    expect(screen.getByText('שלב 2 מתוך 2 · פרטים')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'שמור תצפית' })).toBeTruthy();
  });

  it('goes back to the map from the details, and the back button of the first step cancels', () => {
    const h = renderFlow({ position: spot });
    next();
    fireEvent.click(screen.getByRole('button', { name: 'שנה מיקום' }));
    expect(screen.getByText('שלב 1 מתוך 2 · מיקום')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(h.onCancel).toHaveBeenCalledOnce();
  });

  it('offers a switch to suggest the sighting as the last-seen point and passes it on save', () => {
    const h = renderFlow({ position: spot });
    next();
    expect(screen.queryByText(/התצפית תהפוך לנקודה האחרונה שנראה/)).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'הצע כנקודה אחרונה' }));
    expect(screen.getByText(/התצפית תהפוך לנקודה האחרונה שנראה/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    fireEvent.click(screen.getByRole('button', { name: 'שמור תצפית' }));
    expect(h.onSubmit).toHaveBeenCalledWith(expect.anything(), true);
  });

  it('keeps save off until a source is chosen', () => {
    const h = renderFlow({ position: spot });
    next();
    const save = screen.getByRole('button', { name: 'שמור תצפית' });
    expect(save.hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    expect(save.hasAttribute('disabled')).toBe(false);
    expect(h.onSubmit).not.toHaveBeenCalled();
  });

  it('moves the focus into each step', () => {
    renderFlow({ position: spot });
    expect(document.activeElement?.className).toMatch(/body/);
    (document.activeElement as HTMLElement).blur();
    next();
    expect(document.activeElement?.className).toMatch(/body/);
  });

  it('saves "now" by default, with the source and the trimmed description', () => {
    const h = renderFlow({ position: spot });
    next();
    expect(screen.getByText('21:34 · 05/12/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }));
    fireEvent.change(screen.getByLabelText('תיאור קצר (לא חובה)'), { target: { value: ' כובע אפור ' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמור תצפית' }));
    expect(h.onSubmit).toHaveBeenCalledOnce();
    expect(h.onSubmit.mock.calls[0]?.[0]).toMatchObject({
      position: { type: 'Point', coordinates: spot },
      observedAt: '2026-12-05T19:34:00.000Z',
      source: 'witness',
      description: 'כובע אפור',
    });
  });

  it.each([
    ['עכשיו', '2026-12-05T19:34:00.000Z'],
    ['לפני 5 דק׳', '2026-12-05T19:29:00.000Z'],
    ['לפני שעה', '2026-12-05T18:34:00.000Z'],
  ])('saves the chip %s at the time it names', (chip, observedAt) => {
    const h = renderFlow({ position: spot });
    next();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    fireEvent.click(screen.getByRole('radio', { name: chip }));
    fireEvent.click(screen.getByRole('button', { name: 'שמור תצפית' }));
    expect(h.onSubmit.mock.calls[0]?.[0]).toMatchObject({ observedAt });
  });

  it('saves a time chip as that many minutes before saving', () => {
    const h = renderFlow({ position: spot });
    next();
    fireEvent.click(screen.getByRole('radio', { name: 'אני' }));
    fireEvent.click(screen.getByRole('radio', { name: 'לפני 15 דק׳' }));
    expect(screen.getByText('21:19 · 05/12/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'שמור תצפית' }));
    expect(h.onSubmit.mock.calls[0]?.[0]).toMatchObject({ observedAt: '2026-12-05T19:19:00.000Z', source: 'self' });
  });

  it('opens the exact date and time entry from its chip', () => {
    renderFlow({ position: spot });
    next();
    fireEvent.click(screen.getByRole('radio', { name: 'זמן מדויק' }));
    expect(screen.getByRole('group', { name: 'זמן התצפית' })).toBeTruthy();
  });

  it('tells the app when a field is edited, so an old error can go', () => {
    const h = renderFlow({ position: spot });
    next();
    fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }));
    expect(h.onEdit).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('תיאור קצר (לא חובה)'), { target: { value: 'כובע' } });
    expect(h.onEdit).toHaveBeenCalledTimes(2);
  });

  it('shows why the last save failed and cancels', () => {
    const h = renderFlow({ position: spot, error: 'השינוי לא נשמר. נסו שוב.' });
    expect(screen.getByRole('alert').textContent).toBe('השינוי לא נשמר. נסו שוב.');
    fireEvent.click(screen.getByRole('button', { name: 'בטל' }));
    expect(h.onCancel).toHaveBeenCalledOnce();
  });
});
