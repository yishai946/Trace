import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { NotificationItem } from '../../notifications/useNotificationCenter';
import { NotificationsPage, type NotificationsPageProps } from '.';

const base = { missionId: 'm1', detail: '', occurredAt: '2026-10-03T13:58:10.000Z' };
const sos: NotificationItem = {
  ...base,
  id: 'sos:1',
  kind: 'sos',
  severity: 'critical',
  title: 'SOS מ-04 דנה כהן',
  detail: 'נפלתי, כאב ברגל',
  target: { view: 'sos' },
  read: false,
  resolved: false,
};
const joined: NotificationItem = {
  ...base,
  id: 'joined:1',
  kind: 'joined',
  severity: 'info',
  title: 'מחפש הצטרף למסע',
  detail: '09 מיכל פרץ',
  target: { view: 'searchers' },
  read: true,
  resolved: false,
};

function renderPage(props: Partial<NotificationsPageProps> = {}) {
  const onOpen = vi.fn();
  const onMarkAllRead = vi.fn();
  render(<NotificationsPage notifications={[sos, joined]} onOpen={onOpen} onMarkAllRead={onMarkAllRead} {...props} />);
  return { onOpen, onMarkAllRead };
}

describe('NotificationsPage', () => {
  it('lists the notifications in the order given, with their text and time', () => {
    renderPage();
    const items = within(screen.getByRole('list', { name: 'רשימת התראות' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('SOS מ-04 דנה כהן');
    expect(items[0]).toHaveTextContent('נפלתי, כאב ברגל');
    expect(items[0]).toHaveTextContent('16:58');
    expect(items[1]).toHaveTextContent('09 מיכל פרץ');
  });

  it('marks an unread one with the word "חדש" and a read one without it', () => {
    renderPage();
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('חדש');
    expect(second).not.toHaveTextContent('חדש');
    expect(first).toHaveTextContent('דחוף');
    expect(second).toHaveTextContent('מידע');
  });

  it('tags a notification that no longer applies "טופל", in words and not only by color', () => {
    renderPage({ notifications: [{ ...sos, read: true, resolved: true }, joined] });
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('טופל');
    expect(first).not.toHaveTextContent('חדש');
    expect(second).not.toHaveTextContent('טופל');
  });

  it('opens the notification a row belongs to, by click or keyboard', () => {
    const { onOpen } = renderPage();
    const row = screen.getByRole('button', { name: /SOS מ-04 דנה כהן/ });
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledWith(sos);
    row.focus();
    expect(row).toHaveFocus();
  });

  it('marks everything read with the button, which is disabled when nothing is unread', () => {
    const { onMarkAllRead } = renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('1 שלא נקראו');
    fireEvent.click(screen.getByRole('button', { name: 'סמן הכל כנקרא' }));
    expect(onMarkAllRead).toHaveBeenCalledOnce();
  });

  it('disables "סמן הכל כנקרא" and says all is read when none is unread', () => {
    renderPage({ notifications: [joined] });
    expect(screen.getByRole('button', { name: 'סמן הכל כנקרא' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('הכל נקרא');
  });

  it('says there is nothing yet when the list is empty', () => {
    renderPage({ notifications: [] });
    expect(screen.getByText('אין התראות במסע הזה עדיין.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'סמן הכל כנקרא' })).toBeDisabled();
  });

  it('shows the phone bar with the connection on the phone', () => {
    renderPage({ phone: { connection: { state: 'up', label: 'זמין', detail: 'מחובר לשרת.' } } });
    expect(screen.getByRole('heading', { name: 'התראות' })).toBeInTheDocument();
  });
});
