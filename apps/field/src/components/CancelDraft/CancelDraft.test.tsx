import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CancelDraft } from '.';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useSession } from '../../state/session';
import { assigned } from '../../reports/fixtures';
import { TestProviders } from '../../test/providers';
import { pressBack, release } from '../../test/leaveGuard';
import { ThemeProvider } from '../../theme';

const insets = { top: 0, left: 0, right: 0, bottom: 0 };

beforeEach(() => {
  release.mockClear();
  useSession.setState(useSession.getInitialState());
  useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
});

function setup(dirty: boolean, disabled = false) {
  const onCancel = vi.fn();
  render(
    <SafeAreaInsetsContext.Provider value={insets}>
      <ThemeProvider>
        <CancelDraft dirty={dirty} disabled={disabled} onCancel={onCancel} />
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

  it('lets "back" leave at once when nothing was written', () => {
    setup(false);
    const leave = vi.fn();
    act(() => pressBack(leave));
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('asks on "back" too, and only leaves after the confirmation', () => {
    const onCancel = setup(true);
    const leave = vi.fn();
    act(() => pressBack(leave));
    expect(leave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'בטל ומחק' }));
    expect(release).toHaveBeenCalled();
    expect(leave).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('lifts the guard before "ביטול" leaves', () => {
    const onCancel = setup(true);
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    fireEvent.click(screen.getByRole('button', { name: 'בטל ומחק' }));
    expect(release).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('holds "back" without asking while the form is being sent', () => {
    setup(true, true);
    const leave = vi.fn();
    act(() => pressBack(leave));
    expect(leave).not.toHaveBeenCalled();
    expect(screen.queryByText('לבטל ולמחוק את מה שנכתב?')).toBeNull();
  });

  it('holds nothing once the searcher’s participation ended', () => {
    useSession.setState({ assignmentNotice: { kind: 'ended' } as never });
    setup(true);
    const leave = vi.fn();
    act(() => pressBack(leave));
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('takes the question away, and asks no more, once the participation ends', () => {
    const onCancel = setup(true);
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    act(() => useSession.setState({ assignmentNotice: { kind: 'ended' } as never }));
    expect(screen.queryByText('לבטל ולמחוק את מה שנכתב?')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('says in the question that an SOS was not delivered, and closes it on the way there (#1222)', () => {
    useSession.setState({ participation: assigned });
    useUndeliveredSos.setState({ key: assigned.id, failure: 'offline' });
    render(
      <SafeAreaInsetsContext.Provider value={insets}>
        <TestProviders>
          <CancelDraft dirty onCancel={vi.fn()} />
        </TestProviders>
      </SafeAreaInsetsContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    fireEvent.click(screen.getByRole('link', { name: /ה-SOS לא נמסר/ }));
    expect(screen.queryByText('לבטל ולמחוק את מה שנכתב?')).toBeNull();
  });
});
