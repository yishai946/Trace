import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppNotification } from '../../notifications/types';
import { INFO_TOAST_MS } from './Toast';
import { NotificationToast } from '.';
import { SkipToPopups } from './SkipToPopups';

const base = { missionId: 'm1', detail: '', occurredAt: '2026-10-03T13:58:10.000Z' };
const sos: AppNotification = {
  ...base,
  id: 'sos:1',
  kind: 'sos',
  severity: 'critical',
  title: 'SOS מ-04 דנה כהן',
  detail: 'נפלתי, כאב ברגל',
  target: { view: 'sos' },
};
const joined: AppNotification = {
  ...base,
  id: 'joined:1',
  kind: 'joined',
  severity: 'info',
  title: 'מחפש הצטרף למסע',
  detail: '09 מיכל פרץ',
  target: { view: 'searchers' },
};

function renderToasts(toasts: AppNotification[], compact?: boolean) {
  const onOpen = vi.fn();
  const onDismiss = vi.fn();
  const onOpenPage = vi.fn();
  const view = render(
    <NotificationToast
      toasts={toasts}
      onOpen={onOpen}
      onDismiss={onDismiss}
      onOpenPage={onOpenPage}
      compact={compact}
    />,
  );
  return { onOpen, onDismiss, onOpenPage, ...view };
}

describe('NotificationToast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders nothing without popups', () => {
    const { container } = renderToasts([]);
    expect(container).toBeEmptyDOMElement();
  });

  it('announces a critical one as an alert with its text, and an info one as a status', () => {
    const { unmount } = renderToasts([sos, joined]);
    expect(screen.getByRole('alert')).toHaveTextContent('SOS מ-04 דנה כהן');
    expect(screen.getByRole('alert')).toHaveTextContent('נפלתי, כאב ברגל');
    unmount();
    renderToasts([joined]);
    expect(screen.getByRole('status')).toHaveTextContent('מחפש הצטרף למסע');
  });

  it('keeps a critical popup until it is closed or opened', () => {
    const { onOpen, onDismiss } = renderToasts([sos]);
    act(() => void vi.advanceTimersByTime(10 * INFO_TOAST_MS));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(onOpen).toHaveBeenCalledWith(sos);
    fireEvent.click(screen.getByRole('button', { name: 'סגור התראה' }));
    expect(onDismiss).toHaveBeenCalledWith('sos:1');
  });

  it('closes an info popup by itself after six seconds', () => {
    const { onDismiss } = renderToasts([joined]);
    act(() => void vi.advanceTimersByTime(INFO_TOAST_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledWith('joined:1');
  });

  it('waits while the pointer is on an info popup and starts again when it leaves', () => {
    const { onDismiss } = renderToasts([joined]);
    const toast = screen.getByRole('status');
    fireEvent.mouseEnter(toast);
    act(() => void vi.advanceTimersByTime(3 * INFO_TOAST_MS));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.mouseLeave(toast);
    act(() => void vi.advanceTimersByTime(INFO_TOAST_MS));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('waits while keyboard focus is inside an info popup', () => {
    const { onDismiss } = renderToasts([joined]);
    const open = screen.getByRole('button', { name: 'פתח' });
    fireEvent.focus(open);
    act(() => void vi.advanceTimersByTime(3 * INFO_TOAST_MS));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.blur(open);
    act(() => void vi.advanceTimersByTime(INFO_TOAST_MS));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('shows one popup, the critical one first, and says how many more wait, leading to the page', () => {
    const second = { ...sos, id: 'sos:2', title: 'SOS שני' };
    const { onOpenPage } = renderToasts([joined, sos, second]);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent('SOS מ-04 דנה כהן');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+2 נוספות' }));
    expect(onOpenPage).toHaveBeenCalledOnce();
  });

  it('says nothing about more when there is only one popup', () => {
    renderToasts([sos], true);
    expect(screen.queryByRole('button', { name: /נוספות/ })).not.toBeInTheDocument();
  });

  it('closes the popup with Escape and moves focus to the bell', () => {
    render(<button data-notification-bell>התראות</button>);
    const { onDismiss } = renderToasts([sos]);
    const open = screen.getByRole('button', { name: 'פתח' });
    open.focus();
    fireEvent.keyDown(open, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledWith('sos:1');
    expect(screen.getByRole('button', { name: 'התראות' })).toHaveFocus();
  });

  it('has a skip button that moves focus to the popups, only while there are some', () => {
    const { rerender } = render(<SkipToPopups show={false} />);
    expect(screen.queryByRole('button', { name: 'דלג להתראות' })).not.toBeInTheDocument();
    rerender(
      <>
        <SkipToPopups show />
        <NotificationToast toasts={[sos]} onOpen={vi.fn()} onDismiss={vi.fn()} onOpenPage={vi.fn()} />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'דלג להתראות' }));
    expect(screen.getByRole('group', { name: 'התראות חדשות' })).toHaveFocus();
  });

  it('says in the singular that one more popup waits', () => {
    renderToasts([joined, sos]);
    expect(screen.getByRole('button', { name: '+1 נוספת' })).toBeInTheDocument();
  });
});
