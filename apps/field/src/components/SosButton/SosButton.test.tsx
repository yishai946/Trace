import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SosButton } from '.';
import { routes } from '../../navigation/routes';
import { ThemeProvider } from '../../theme';

const push = vi.hoisted(() => vi.fn());
const available = vi.hoisted(() => ({ value: true }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push, navigate: push, replace: push }) }));
vi.mock('../../navigation/useSosAvailable', () => ({ useSosAvailable: () => available.value }));

beforeEach(() => {
  push.mockClear();
  available.value = true;
});

describe('SosButton (#570)', () => {
  it('opens the SOS screen, where the 3 second hold is what sends it', () => {
    render(<SosButton />, { wrapper: ThemeProvider });
    fireEvent.click(screen.getByRole('button', { name: 'SOS, פתח את מסך החירום' }));
    expect(push).toHaveBeenCalledWith(routes.sos, { dangerouslySingular: true });
  });

  it('says SOS on the circle, not only to a screen reader (#1138)', () => {
    render(<SosButton />, { wrapper: ThemeProvider });
    expect(screen.getByText('SOS')).toBeInTheDocument();
  });

  it('is gone once no SOS can be sent', () => {
    available.value = false;
    render(<SosButton />, { wrapper: ThemeProvider });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens SOS over a report form, so "back" returns to it (#1239)', () => {
    render(<SosButton overForm />, { wrapper: ThemeProvider });
    fireEvent.click(screen.getByRole('button', { name: 'SOS, פתח את מסך החירום' }));
    expect(push).toHaveBeenCalledWith('/sos-over-form', { dangerouslySingular: true });
  });
});
