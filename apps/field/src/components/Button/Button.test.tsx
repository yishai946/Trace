import { size, themes } from '@trace/design';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '.';
import { buttonColors } from './buttonColors';
import { ThemeProvider } from '../../theme';

describe('Button', () => {
  it('is a button named by its label', () => {
    const onPress = vi.fn();
    render(<Button label="אמת והמשך" onPress={onPress} />, { wrapper: ThemeProvider });

    fireEvent.click(screen.getByRole('button', { name: 'אמת והמשך' }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('takes a separate screen reader label when the visible label is not enough', () => {
    render(<Button label="SOS" accessibilityLabel="הפעל SOS" />, { wrapper: ThemeProvider });
    expect(screen.getByRole('button', { name: 'הפעל SOS' })).toBeInTheDocument();
  });

  it('says when it is disabled and ignores presses', () => {
    const onPress = vi.fn();
    render(<Button label="שלח" disabled onPress={onPress} />, { wrapper: ThemeProvider });

    const button = screen.getByRole('button', { name: 'שלח' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('a ghost button is named by its label and keeps no border', () => {
    render(<Button label="שליחת קוד חדש" variant="ghost" />, { wrapper: ThemeProvider });
    expect(screen.getByRole('button', { name: 'שליחת קוד חדש' })).toHaveStyle({ borderColor: 'rgba(0, 0, 0, 0)' });
  });
});

describe('Button trailing word', () => {
  it('shows a quiet word at the end, as part of the button', () => {
    render(<Button label="צרף תמונה" trailing="אופציונלי" />, { wrapper: ThemeProvider });
    expect(screen.getByRole('button', { name: 'צרף תמונה' })).toHaveTextContent('אופציונלי');
  });

  it('shows a count after the label', () => {
    render(<Button label="דיווחים בפוליגון" badge="3" />, { wrapper: ThemeProvider });
    expect(screen.getByText('3')).toBeInTheDocument();
  });
});

describe('Button sizes', () => {
  it.each([
    ['sm', size.touchTarget],
    ['md', size.controlHLg],
    ['lg', size.controlHXl],
    ['xl', size.controlHXxl],
  ] as const)('a %s button is at least %ipx high', (buttonSize, height) => {
    render(<Button label="התחל חיפוש" size={buttonSize} />, { wrapper: ThemeProvider });
    expect(screen.getByRole('button')).toHaveStyle({ minHeight: `${height}px` });
  });

  it('a stacked button is a tile with its icon above the label', () => {
    render(<Button label="דיווח שטח" icon="reports" stacked />, { wrapper: ThemeProvider });
    expect(screen.getByRole('button')).toHaveStyle({ flexDirection: 'column', minHeight: `${size.controlHTile}px` });
  });
});

describe('Button readability', () => {
  it('a disabled button keeps full opacity, so it can be read in the sun', () => {
    render(<Button label="שלח" variant="primary" disabled />, { wrapper: ThemeProvider });
    expect(screen.getByRole('button')).toHaveStyle({ opacity: 1 });
  });

  it.each(['night', 'day'] as const)('a disabled button does not look like an enabled one (%s)', (themeId) => {
    const { color } = themes[themeId];
    const variants = ['primary', 'secondary', 'danger', 'dangerOutline', 'ghost'] as const;
    for (const variant of variants) {
      expect(buttonColors(color, variant, true).ink).not.toBe(buttonColors(color, variant, false).ink);
    }
    expect(buttonColors(color, 'secondary', true).border).toBe('transparent');
    expect(buttonColors(color, 'primary', true).fill).toBe(color.surfaceSunken);
  });
});
