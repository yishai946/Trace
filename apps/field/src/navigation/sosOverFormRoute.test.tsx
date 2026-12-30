import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SosOverFormScreen from '../app/sos-over-form';

vi.mock('../components/SosScreen', () => ({
  SosScreen: ({ overForm }: { overForm?: boolean }) => <p>{overForm ? 'SOS over a form' : 'SOS'}</p>,
}));
vi.mock('../components/AlertBanners', () => ({ AlertBanners: () => <p>alerts</p> }));

describe('the SOS over a form route', () => {
  it('shows the SOS screen without a tab bar, with the alerts over it', () => {
    render(<SosOverFormScreen />);
    expect(screen.getByText('SOS over a form')).toBeInTheDocument();
    expect(screen.getByText('alerts')).toBeInTheDocument();
  });
});
