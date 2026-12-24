import { maptilerProvider } from '@trace/map';
import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchLauncher } from '.';

const provider = maptilerProvider('test');

function setReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

const box = () => screen.getByRole('combobox').closest('[data-state]');

/** Presses a key on the focused element (or the page) and says whether the page kept the browser's own action. */
function press(init: KeyboardEventInit, target: Element = document.activeElement ?? document.body) {
  const event = createEvent.keyDown(target, init);
  fireEvent(target, event);
  return event.defaultPrevented;
}

describe('SearchLauncher', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows only a magnifier button until it is pressed, then focuses the field', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'חיפוש מקום' }));
    expect(screen.getByRole('combobox', { name: 'חיפוש מקום' })).toHaveFocus();
  });

  it('opens with Ctrl+K, focuses the field, names the shortcut and keeps the browser from taking the keys', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    expect(press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body)).toBe(true);
    const field = screen.getByRole('combobox', { name: 'חיפוש מקום' });
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('placeholder', expect.stringContaining('Ctrl+K'));
  });

  it('opens with Cmd+K on a Mac', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    expect(press({ key: 'k', code: 'KeyK', metaKey: true }, document.body)).toBe(true);
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('opens with Ctrl+K on a Hebrew keyboard layout, where the key reads ל', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    expect(press({ key: 'ל', code: 'KeyK', ctrlKey: true }, document.body)).toBe(true);
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('takes Ctrl+K before a control that stops the key from reaching the page', () => {
    render(
      <>
        <button type="button" onKeyDown={(e) => e.stopPropagation()}>
          אחר
        </button>
        <SearchLauncher provider={provider} onSelect={vi.fn()} />
      </>,
    );
    const other = screen.getByRole('button', { name: 'אחר' });
    other.focus();
    expect(press({ key: 'k', code: 'KeyK', ctrlKey: true }, other)).toBe(true);
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('brings the focus back to the open field on Ctrl+K', () => {
    // The typed text asks the geocoder; this test needs no answer.
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    render(
      <>
        <button type="button">אחר</button>
        <SearchLauncher provider={provider} onSelect={vi.fn()} />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'חיפוש מקום' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'עפולה' } });
    screen.getByText('אחר').focus();
    expect(press({ key: 'k', code: 'KeyK', ctrlKey: true })).toBe(true);
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('leaves other keys and other shortcuts to the browser', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    expect(press({ key: 'k', code: 'KeyK' }, document.body)).toBe(false);
    expect(press({ key: 'K', code: 'KeyK', ctrlKey: true, shiftKey: true }, document.body)).toBe(false);
    expect(press({ key: 'l', code: 'KeyL', ctrlKey: true }, document.body)).toBe(false);
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('closes on Escape with a closing animation, then gives the focus back to the magnifier', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    expect(box()).toHaveAttribute('data-state', 'closing');
    fireEvent.animationEnd(box() ?? document.body);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('button', { name: 'חיפוש מקום' })).toHaveFocus();
  });

  it('closes with the animation when the focus leaves the empty field (a click outside)', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body);
    fireEvent.blur(screen.getByRole('combobox'));
    expect(box()).toHaveAttribute('data-state', 'closing');
    fireEvent.animationEnd(box() ?? document.body);
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('plays the closing animation when it closes before the opening one has ended', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    // Switching to the closing animation cuts the opening one short.
    fireEvent(box() ?? document.body, new Event('animationcancel', { bubbles: true }));
    expect(box()).toHaveAttribute('data-state', 'closing');
    fireEvent.animationEnd(box() ?? document.body);
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('still closes if the closing animation never reports its end', () => {
    vi.useFakeTimers();
    try {
      render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
      press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body);
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
      act(() => vi.advanceTimersByTime(400));
      expect(screen.queryByRole('combobox')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens again if Ctrl+K comes while it is closing', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    press({ key: 'k', code: 'KeyK', ctrlKey: true });
    expect(box()).toHaveAttribute('data-state', 'open');
    fireEvent.animationEnd(box() ?? document.body);
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('closes at once without an animation when the device asks for reduced motion', () => {
    setReducedMotion(true);
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    press({ key: 'k', code: 'KeyK', ctrlKey: true }, document.body);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('button', { name: 'חיפוש מקום' })).toHaveFocus();
  });
});
