import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NavControls } from './index';

const props = {
  bearing: 0,
  onResetNorth: vi.fn(),
  onTurn: vi.fn(),
  onZoomIn: vi.fn(),
  onZoomOut: vi.fn(),
  onMyLocation: vi.fn(),
  locating: false,
  onLkp: vi.fn(),
  onRally: vi.fn(),
};

const hidden = (name: string) => screen.queryByRole('button', { name }) === null;

describe('NavControls', () => {
  it('keeps my location and the zoom in view and the other tools behind the tab', () => {
    render(<NavControls {...props} />);
    for (const name of ['המיקום שלי', 'התקרב', 'התרחק']) expect(screen.getByRole('button', { name })).toBeTruthy();
    expect(hidden('נראה לאחרונה')).toBe(true);
    expect(hidden('נקודת כינוס')).toBe(true);
    expect(hidden('חזרה לצפון')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'עוד כלים' }));
    expect(screen.getByRole('button', { name: 'נראה לאחרונה' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'נקודת כינוס' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'פחות כלים' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'פחות כלים' }));
    expect(hidden('נקודת כינוס')).toBe(true);
    expect(screen.getByRole('button', { name: 'עוד כלים' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('puts the tab first, on the top edge of the column, before the tools it opens', () => {
    const { container } = render(<NavControls {...props} />);
    const tab = screen.getByRole('button', { name: 'עוד כלים' });
    const buttons = [...container.querySelectorAll('button')];
    expect(buttons[0]).toBe(tab);
    // The tools stay in the page while closed, so they can fold away with an animation, but cannot be reached.
    const more = document.getElementById(tab.getAttribute('aria-controls') ?? '');
    expect(more).toHaveAttribute('inert');
    expect(more).toHaveAttribute('data-open', 'false');
    fireEvent.click(tab);
    expect(more).not.toHaveAttribute('inert');
    expect(more).toHaveAttribute('data-open', 'true');
  });

  it('folds the extra tools with the rest, and marks the tab while one of them is on', () => {
    const tools = <button aria-label="בדיקת אזור" type="button" />;
    const { rerender } = render(<NavControls {...props} tools={tools} />);
    const tab = screen.getByRole('button', { name: 'עוד כלים' });
    const more = document.getElementById(tab.getAttribute('aria-controls') ?? '');
    expect(hidden('בדיקת אזור')).toBe(true);
    expect(more?.querySelector('[aria-label="בדיקת אזור"]')).not.toBeNull();
    expect(tab).not.toHaveAttribute('data-active');

    rerender(<NavControls {...props} tools={tools} toolsActive />);
    expect(tab).toHaveAttribute('data-active', 'true');
    fireEvent.click(tab);
    expect(screen.getByRole('button', { name: 'בדיקת אזור' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'ניווט במפה' })).toHaveAttribute('data-map-tools', 'open');
  });
});
