import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AddMenu } from '.';

const open = () => fireEvent.click(screen.getByRole('button', { name: 'הוסף למפה' }));

describe('AddMenu', () => {
  it('offers a search area, a sighting and measuring (a last-seen point comes from a sighting), and no rally point (the mission details own it)', () => {
    render(<AddMenu onSearchArea={vi.fn()} onSighting={vi.fn()} onMeasure={vi.fn()} />);
    open();
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(items).toEqual([
      'הוסף אזור חיפוש',
      'חלוקה חכמה לאזורי חיפוש',
      'יצירת אזור על בסיס פילוג הסתברות',
      'תצפית חדשה',
      'הוסף מד מרחק',
    ]);
  });

  it('starts the smart split, and disables it without a probability map', () => {
    const onSmartSplit = vi.fn();
    const { unmount } = render(<AddMenu onSearchArea={vi.fn()} onSmartSplit={onSmartSplit} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'חלוקה חכמה לאזורי חיפוש' }));
    expect(onSmartSplit).toHaveBeenCalledOnce();
    unmount();
    render(<AddMenu onSearchArea={vi.fn()} />);
    open();
    expect(screen.getByRole('menuitem', { name: 'חלוקה חכמה לאזורי חיפוש' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows an icon before the label of every item, and reports the open state on the button', () => {
    render(<AddMenu onSearchArea={vi.fn()} onSighting={vi.fn()} onMeasure={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'הוסף למפה' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    open();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    for (const item of screen.getAllByRole('menuitem')) {
      expect(item.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    }
  });

  it('starts a search area from the recommended area, and disables it without a probability map', () => {
    const onRecommended = vi.fn();
    const { unmount } = render(<AddMenu onSearchArea={vi.fn()} onRecommended={onRecommended} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'יצירת אזור על בסיס פילוג הסתברות' }));
    expect(onRecommended).toHaveBeenCalledOnce();
    unmount();
    render(<AddMenu onSearchArea={vi.fn()} />);
    open();
    expect(screen.getByRole('menuitem', { name: 'יצירת אזור על בסיס פילוג הסתברות' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('starts a search area and a measurement from the menu', () => {
    const handlers = { onSearchArea: vi.fn(), onMeasure: vi.fn() };
    render(<AddMenu {...handlers} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'הוסף אזור חיפוש' }));
    expect(handlers.onSearchArea).toHaveBeenCalledOnce();
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'הוסף מד מרחק' }));
    expect(handlers.onMeasure).toHaveBeenCalledOnce();
  });

  it('runs the chosen action', () => {
    const handlers = { onSighting: vi.fn() };
    render(<AddMenu {...handlers} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'תצפית חדשה' }));
    expect(handlers.onSighting).toHaveBeenCalledOnce();
  });

  it('disables an action with no handler, as when offline or after the mission ended', () => {
    render(<AddMenu onMeasure={vi.fn()} />);
    open();
    expect(screen.getByRole('menuitem', { name: 'תצפית חדשה' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'הוסף מד מרחק' })).not.toHaveAttribute('aria-disabled');
  });

  it('is disabled as a whole when nothing can be added', () => {
    render(<AddMenu />);
    expect(screen.getByRole('button', { name: 'הוסף למפה' })).toBeDisabled();
  });
});
