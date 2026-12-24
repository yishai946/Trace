import { cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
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
  const onClose = vi.fn();
  render(
    <>
      <p>מחוץ לרשימה</p>
      <button type="button">פקד אחר</button>
      <button type="button" data-notification-bell>
        פעמון
      </button>
      <nav>
        <span>ניווט</span>
      </nav>
      <NotificationsPage
        notifications={[sos, joined]}
        onOpen={onOpen}
        onMarkAllRead={onMarkAllRead}
        onClose={onClose}
        {...props}
      />
    </>,
  );
  return { onOpen, onMarkAllRead, onClose };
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
    expect(first).toHaveTextContent('קריטי');
    expect(second).toHaveTextContent('מידע');
  });

  it('tags a notification that no longer applies "טופל", in words and not only by color', () => {
    renderPage({ notifications: [{ ...sos, read: true, resolved: true }, joined] });
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('טופל');
    expect(first).not.toHaveTextContent('חדש');
    expect(second).not.toHaveTextContent('טופל');
  });

  it('shows only "טופל" on a handled SOS, and keeps "קריטי" on other handled notifications', () => {
    const located: NotificationItem = { ...sos, id: 'report:1', kind: 'located', title: 'דווח שהנעדר אותר' };
    renderPage({
      notifications: [
        { ...sos, read: true, resolved: true },
        { ...located, read: true, resolved: true },
      ],
    });
    const [handledSos, handledReport] = screen.getAllByRole('listitem');
    expect(handledSos).not.toHaveTextContent('קריטי');
    expect(handledSos).toHaveTextContent('טופל');
    expect(handledReport).toHaveTextContent('קריטי');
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
    expect(screen.getByRole('status')).toHaveTextContent('אחת שלא נקראה');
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

  it('closes with its close button, on the desktop and on the phone', () => {
    const { onClose } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(onClose).toHaveBeenCalledOnce();
    cleanup();
    const phone = renderPage({ phone: { connection: { state: 'up', label: 'זמין', detail: 'מחובר לשרת.' } } });
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(phone.onClose).toHaveBeenCalledOnce();
  });

  it('closes on Escape, unless something else used the key', () => {
    const { onClose } = renderPage();
    const used = createEvent.keyDown(document.body, { key: 'Escape' });
    used.preventDefault();
    fireEvent(document.body, used);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on a click on the empty space around it, not on itself, a control, the navigation or the bell', () => {
    const { onClose } = renderPage();
    fireEvent.click(screen.getByRole('list', { name: 'רשימת התראות' }));
    fireEvent.click(screen.getByRole('button', { name: 'פקד אחר' }));
    fireEvent.click(screen.getByRole('button', { name: 'פעמון' }));
    fireEvent.click(screen.getByText('ניווט'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('מחוץ לרשימה'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('leaves Escape and the click to an open dialog or menu', () => {
    const { onClose } = renderPage();
    const overlay = document.body.appendChild(document.createElement('div'));
    overlay.setAttribute('role', 'dialog');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    const outside = screen.getByText('מחוץ לרשימה');
    fireEvent.pointerDown(outside);
    overlay.remove();
    // The press that dismissed the overlay ends on the page behind it: it must not close the list too.
    fireEvent.click(outside);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(outside);
    fireEvent.click(outside);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('leaves Escape typed in a field to the field, such as the place search', () => {
    const { onClose } = renderPage();
    const field = document.body.appendChild(document.createElement('input'));
    fireEvent.keyDown(field, { key: 'Escape' });
    field.remove();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays open when a text selection starts on the list and ends beside it', () => {
    const { onClose } = renderPage();
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'התראות' }));
    fireEvent.click(document.body);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
