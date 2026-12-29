import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationList } from '.';
import { useNotificationCenter, type FieldNotification } from '../../notifications/center';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
const onShowMessages = vi.fn();
vi.mock('expo-router', () => ({ useRouter: () => ({ push }) }));

const note = (id: string, overrides: Partial<FieldNotification> = {}): FieldNotification => ({
  id,
  kind: 'message',
  title: `כותרת ${id}`,
  text: `טקסט ${id}`,
  href: null,
  occurredAt: '2026-12-04T10:00:00.000Z',
  ...overrides,
});

beforeEach(() => {
  push.mockClear();
  onShowMessages.mockClear();
  useNotificationCenter.setState(useNotificationCenter.getInitialState());
});

const show = () =>
  render(
    <TestProviders>
      <NotificationList onShowMessages={onShowMessages} />
    </TestProviders>,
  );

describe('NotificationList', () => {
  it('says so when there is nothing yet', () => {
    show();
    expect(screen.getByText('אין התראות במסע הזה עדיין.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'סמן הכל כנקרא' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('lists the notifications newest first and counts the unread', () => {
    useNotificationCenter.getState().add(note('a'));
    useNotificationCenter.getState().add(note('b'));
    show();
    const titles = screen.getAllByRole('listitem').map((item) => item.textContent ?? '');
    expect(titles[0]).toContain('כותרת b');
    expect(titles[1]).toContain('כותרת a');
    expect(screen.getByRole('status').textContent).toBe('2 שלא נקראו');
  });

  it('marks all as read', () => {
    useNotificationCenter.getState().add(note('a'));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'סמן הכל כנקרא' }));
    expect(screen.getByRole('status').textContent).toBe('הכל נקרא');
  });

  it('opens the screen of a notification and marks it read; one without a screen only marks it read', () => {
    useNotificationCenter.getState().add(note('a', { href: '/sos' }));
    useNotificationCenter.getState().add(note('b'));
    show();
    fireEvent.click(screen.getByRole('button', { name: /כותרת a/ }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
    fireEvent.click(screen.getByRole('button', { name: /כותרת b/ }));
    expect(push).toHaveBeenCalledTimes(1);
    expect(useNotificationCenter.getState().read.sort()).toEqual(['a', 'b']);
  });

  it('announces the unread state and the time in the name of a row', () => {
    useNotificationCenter.getState().add(note('a'));
    show();
    expect(screen.getByRole('button', { name: /^חדשה, כותרת a: טקסט a, / })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /כותרת a/ }));
    expect(screen.getByRole('button', { name: /^כותרת a: טקסט a, / })).toBeTruthy();
  });

  it('shows the messages for a notification of one, without opening another screen', () => {
    useNotificationCenter.getState().add(note('a', { href: '/messages' }));
    show();
    fireEvent.click(screen.getByRole('button', { name: /כותרת a/ }));
    expect(onShowMessages).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});
