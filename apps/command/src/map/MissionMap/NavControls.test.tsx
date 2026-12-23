import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NavControls } from './NavControls';

const props = {
  bearing: 0,
  onResetNorth: vi.fn(),
  onTurn: vi.fn(),
  onZoomIn: vi.fn(),
  onZoomOut: vi.fn(),
  onMyLocation: vi.fn(),
  locating: false,
  onLkp: vi.fn(),
  onRally: vi.fn(),
};

describe('NavControls', () => {
  it('keeps my location and the zoom in view and the other tools behind the arrow', () => {
    render(<NavControls {...props} />);
    for (const name of ['המיקום שלי', 'התקרב', 'התרחק']) expect(screen.getByRole('button', { name })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'נראה לאחרונה' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'נקודת כינוס' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'עוד כלים' }));
    expect(screen.getByRole('button', { name: 'נראה לאחרונה' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'נקודת כינוס' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'פחות כלים' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'פחות כלים' }));
    expect(screen.queryByRole('button', { name: 'נקודת כינוס' })).toBeNull();
  });
});
