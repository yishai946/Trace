import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CancelDraft } from '.';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../theme';

const insets = { top: 0, left: 0, right: 0, bottom: 0 };

function setup(dirty: boolean) {
  const onCancel = vi.fn();
  render(
    <SafeAreaInsetsContext.Provider value={insets}>
      <ThemeProvider>
        <CancelDraft dirty={dirty} onCancel={onCancel} />
      </ThemeProvider>
    </SafeAreaInsetsContext.Provider>,
  );
  return onCancel;
}

describe('CancelDraft', () => {
  it('leaves at once when nothing was written', () => {
    const onCancel = setup(false);
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('asks before throwing away a draft, and keeps it on "המשך לערוך"', () => {
    const onCancel = setup(true);
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'המשך לערוך' }));
    expect(screen.queryByText('לבטל ולמחוק את מה שנכתב?')).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('cancels after the confirmation', () => {
    const onCancel = setup(true);
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    fireEvent.click(screen.getByRole('button', { name: 'בטל ומחק' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
