import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationBell } from '.';
import { useNotificationCenter } from '../../notifications/center';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
vi.mock('expo-router', () => ({ useRouter: () => ({ push }) }));

const add = (id: string) =>
  useNotificationCenter
    .getState()
    .add({ id, kind: 'lkp', title: 't', text: 'x', href: null, occurredAt: '2026-12-04T10:00:00.000Z' });

beforeEach(() => {
  push.mockClear();
  useNotificationCenter.setState(useNotificationCenter.getInitialState());
});

const show = () =>
  render(
    <TestProviders>
      <NotificationBell />
    </TestProviders>,
  );

describe('NotificationBell', () => {
  it('is named "התראות" and shows no count when everything is read', () => {
    show();
    expect(screen.getByRole('button', { name: 'התראות' })).toBeTruthy();
    expect(screen.queryByText('1')).toBeNull();
  });

  it('shows how many are unread, also in its name', () => {
    add('a');
    add('b');
    show();
    expect(screen.getByRole('button', { name: 'התראות, 2 שלא נקראו' })).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('opens the notifications page', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'התראות' }));
    expect(push).toHaveBeenCalledWith('/notifications', { dangerouslySingular: true });
  });
});
