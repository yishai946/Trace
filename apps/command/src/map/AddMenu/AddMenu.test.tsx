import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AddMenu } from '.';

const open = () => fireEvent.click(screen.getByRole('button', { name: 'הוסף למפה' }));

describe('AddMenu', () => {
  it('offers a new sighting, rally point and last-seen point', () => {
    render(<AddMenu onSighting={vi.fn()} onRallyPoint={vi.fn()} onLastSeen={vi.fn()} />);
    open();
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(items).toEqual(['תצפית חדשה', 'נקודת כינוס חדשה', 'נקודה אחרונה שנראה חדשה']);
  });

  it('runs the chosen action', () => {
    const handlers = { onSighting: vi.fn(), onRallyPoint: vi.fn(), onLastSeen: vi.fn() };
    render(<AddMenu {...handlers} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'נקודת כינוס חדשה' }));
    expect(handlers.onRallyPoint).toHaveBeenCalledOnce();
    expect(handlers.onSighting).not.toHaveBeenCalled();
    expect(handlers.onLastSeen).not.toHaveBeenCalled();
  });

  it('disables an action with no handler, as when offline or after the mission ended', () => {
    render(<AddMenu onRallyPoint={vi.fn()} />);
    open();
    expect(screen.getByRole('menuitem', { name: 'תצפית חדשה' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'נקודה אחרונה שנראה חדשה' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'נקודת כינוס חדשה' })).not.toHaveAttribute('aria-disabled');
  });

  it('is disabled as a whole when nothing can be added', () => {
    render(<AddMenu />);
    expect(screen.getByRole('button', { name: 'הוסף למפה' })).toBeDisabled();
  });
});
