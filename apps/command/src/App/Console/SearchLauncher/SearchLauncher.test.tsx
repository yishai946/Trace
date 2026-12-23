import { maptilerProvider } from '@trace/map';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchLauncher } from '.';

const provider = maptilerProvider('test');

describe('SearchLauncher', () => {
  it('shows only a magnifier button until it is pressed, then focuses the field', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'חיפוש מקום' }));
    expect(screen.getByRole('combobox', { name: 'חיפוש מקום' })).toHaveFocus();
  });

  it('opens with Ctrl+K and names the shortcut in the field', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    const field = screen.getByRole('combobox', { name: 'חיפוש מקום' });
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('placeholder', expect.stringContaining('Ctrl+K'));
  });

  it('closes on Escape', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('button', { name: 'חיפוש מקום' })).toBeTruthy();
  });

  it('closes when the focus leaves the empty field', () => {
    render(<SearchLauncher provider={provider} onSelect={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    fireEvent.blur(screen.getByRole('combobox'));
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
