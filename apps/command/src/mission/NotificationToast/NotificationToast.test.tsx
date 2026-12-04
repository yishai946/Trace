import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppNotification } from '../../notifications/types';
import { INFO_TOAST_MS } from './Toast';
import { MAX_TOASTS, NotificationToast } from '.';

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
  const view = render(<NotificationToast toasts={toasts} onOpen={onOpen} onDismiss={onDismiss} compact={compact} />);
  return { onOpen, onDismiss, ...view };
}

describe('NotificationToast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders nothing without popups', () => {
    const { container } = renderToasts([]);
    expect(container).toBeEmptyDOMElement();
  });

  it('announces a critical one as an alert with its text, and an info one as a status', () => {
    renderToasts([sos, joined]);
    expect(screen.getByRole('alert')).toHaveTextContent('SOS מ-04 דנה כהן');
    expect(screen.getByRole('alert')).toHaveTextContent('נפלתי, כאב ברגל');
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

  it('shows at most three popups, and only the newest on the phone', () => {
    const many = Array.from({ length: MAX_TOASTS + 2 }, (_, i) => ({ ...sos, id: `sos:${i}`, title: `SOS ${i}` }));
    const { unmount } = renderToasts(many);
    expect(screen.getAllByRole('alert')).toHaveLength(MAX_TOASTS);
    unmount();
    renderToasts(many, true);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });
});
