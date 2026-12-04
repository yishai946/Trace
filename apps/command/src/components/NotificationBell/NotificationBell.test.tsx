import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NotificationBell } from '.';

describe('NotificationBell', () => {
  it('is a button named "התראות" without a count when nothing is unread', () => {
    render(<NotificationBell unreadCount={0} onPress={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'התראות' })).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('puts the unread count in its name and on its badge', () => {
    render(<NotificationBell unreadCount={3} onPress={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'התראות, 3 שלא נקראו' })).toHaveTextContent('3');
  });

  it('caps the badge at 99+ but keeps the exact count in the name', () => {
    render(<NotificationBell unreadCount={120} onPress={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'התראות, 120 שלא נקראו' })).toHaveTextContent('99+');
  });

  it('opens the page with the keyboard and with the pointer', () => {
    const onPress = vi.fn();
    render(<NotificationBell unreadCount={1} onPress={onPress} />);
    const bell = screen.getByRole('button');
    fireEvent.keyDown(bell, { key: 'Enter' });
    fireEvent.keyUp(bell, { key: 'Enter' });
    fireEvent.click(bell);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('shows its tooltip on keyboard focus', async () => {
    render(<NotificationBell unreadCount={2} onPress={vi.fn()} />);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => screen.getByRole('button').focus());
    expect(await screen.findByRole('tooltip')).toHaveTextContent('התראות, 2 שלא נקראו');
  });

  it('marks the page it leads to as current', () => {
    render(<NotificationBell unreadCount={0} current onPress={vi.fn()} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-current', 'page');
  });
});
