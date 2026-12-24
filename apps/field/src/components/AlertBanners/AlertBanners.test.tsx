import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AlertBanners } from '.';
import { useAlerts } from '../../alerts';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
vi.mock('expo-router', () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  push.mockClear();
  useAlerts.setState(useAlerts.getInitialState());
});

const show = () =>
  render(
    <TestProviders>
      <AlertBanners />
    </TestProviders>,
  );

describe('AlertBanners', () => {
  it('shows nothing when there is no alert', () => {
    show();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('announces each alert with its title and text', () => {
    useAlerts
      .getState()
      .raise({ id: 'a', kind: 'details', title: 'פרטי הנעדר עודכנו', text: 'עודכן: גיל', href: null });
    show();
    expect(screen.getByRole('alert').textContent).toContain('פרטי הנעדר עודכנו');
    expect(screen.getByRole('alert').textContent).toContain('עודכן: גיל');
  });

  it('opens the messages from the pop-up of a message', () => {
    useAlerts
      .getState()
      .raise({ id: 'm', kind: 'message', title: 'הודעה קריטית מהמנהל', text: 'חוזרים', href: '/messages' });
    show();
    expect(screen.getByRole('alert').textContent).toContain('הודעה קריטית מהמנהל: חוזרים');
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(push).toHaveBeenCalledWith('/messages', { dangerouslySingular: true });
  });

  it('opens the screen of an alert and removes it', () => {
    useAlerts.getState().raise({ id: 'a', kind: 'sos', title: 'SOS', text: 'x', href: '/sos' });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
    expect(useAlerts.getState().alerts).toEqual([]);
  });

  it('offers no open button when the alert has no screen, and dismisses it', () => {
    useAlerts.getState().raise({ id: 'b', kind: 'details', title: 'פרטי הנעדר עודכנו', text: 'x', href: null });
    show();
    expect(screen.queryByRole('button', { name: 'פתח' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the open and close buttons inside the alert card', () => {
    useAlerts.getState().raise({ id: 'm', kind: 'message', title: 'הודעה', text: 'x', href: '/messages' });
    show();
    const card = within(screen.getByRole('alert'));
    expect(card.getByRole('button', { name: 'פתח' })).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'סגור' })).toBeInTheDocument();
  });

  it('takes its own room above the screen instead of floating over the map banner', () => {
    useAlerts.getState().raise({ id: 'a', kind: 'lkp', title: 'ה-LKP עודכן', text: 'x', href: null });
    show();
    for (let node: Element | null = screen.getByRole('alert'); node; node = node.parentElement) {
      expect(getComputedStyle(node).position).not.toBe('absolute');
    }
  });

  it('truncates a long message, which "פתח" shows in full, and never an SOS, which has no other screen', () => {
    const { raise } = useAlerts.getState();
    raise({ id: 'm', kind: 'message', title: 'הודעה', text: 'ארוכה', href: '/messages' });
    raise({ id: 's', kind: 'sos', title: 'SOS', text: 'ארוכה', href: null });
    show();
    const clamp = (text: string) => getComputedStyle(screen.getByText(text)).getPropertyValue('-webkit-line-clamp');
    expect(clamp('הודעה: ארוכה')).toBe('2');
    expect(clamp('SOS: ארוכה')).toBe('none');
  });

  it('keeps an SOS above newer alerts, so it is never the one scrolled out of sight', () => {
    const { raise } = useAlerts.getState();
    raise({ id: 's', kind: 'sos', title: 'SOS', text: 'x', href: null });
    raise({ id: 'm', kind: 'message', title: 'הודעה', text: 'y', href: '/messages' });
    show();
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['SOS: xסגור', 'הודעה: yפתחסגור']);
  });
});
