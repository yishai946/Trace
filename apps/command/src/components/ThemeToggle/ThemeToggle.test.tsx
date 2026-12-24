import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeToggle } from '.';
import { ThemeProvider } from '../../theme/theme';

const renderToggle = () =>
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );

describe('ThemeToggle', () => {
  afterEach(() => localStorage.clear());

  it('is one button that names the current scheme and the next one', () => {
    localStorage.setItem('trace.theme', 'day');
    renderToggle();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'ערכת צבעים: יום. מעבר ללילה' })).toBeInTheDocument();
  });

  it('moves day, night, follow the device and back to day with each press', () => {
    localStorage.setItem('trace.theme', 'day');
    renderToggle();
    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.dataset.theme).toBe('night');
    expect(screen.getByRole('button', { name: 'ערכת צבעים: לילה. מעבר להתאמה למכשיר' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(localStorage.getItem('trace.theme')).toBe('system');
    expect(screen.getByRole('button', { name: 'ערכת צבעים: לפי המכשיר. מעבר ליום' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.dataset.theme).toBe('day');
  });
});
