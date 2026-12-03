import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapToolbar } from '.';

const base = {
  tool: 'select' as const,
  onToolChange: vi.fn(),
  terrain: { hillshade: true, contours: true, terrain3d: false },
  onTerrainChange: vi.fn(),
};

describe('MapToolbar sighting tool', () => {
  it('is disabled without a handler, as when offline or after the mission ended', () => {
    render(<MapToolbar {...base} />);
    expect(screen.getByRole('button', { name: 'הוסף תצפית' }).hasAttribute('disabled')).toBe(true);
  });

  it('starts adding a sighting and shows as pressed while active', () => {
    const onSighting = vi.fn();
    const { rerender } = render(<MapToolbar {...base} onSighting={onSighting} />);
    const tool = screen.getByRole('button', { name: 'הוסף תצפית' });
    expect(tool.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(tool);
    expect(onSighting).toHaveBeenCalledOnce();
    rerender(<MapToolbar {...base} onSighting={onSighting} sightingActive />);
    expect(screen.getByRole('button', { name: 'הוסף תצפית' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('MapToolbar shape and measure tools', () => {
  it.each([
    ['מלבן', 'rectangle'],
    ['עיגול', 'circle'],
    ['מדידת מרחק', 'measure'],
  ] as const)('%s selects its tool and a second press returns to selection', (name, tool) => {
    const onToolChange = vi.fn();
    const { rerender } = render(<MapToolbar {...base} onToolChange={onToolChange} />);
    fireEvent.click(screen.getByRole('button', { name }));
    expect(onToolChange).toHaveBeenLastCalledWith(tool);
    rerender(<MapToolbar {...base} tool={tool} onToolChange={onToolChange} />);
    expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name }));
    expect(onToolChange).toHaveBeenLastCalledWith('select');
  });

  it('turns the shapes off with drawing, but keeps measuring', () => {
    render(<MapToolbar {...base} drawingDisabled />);
    expect(screen.getByRole('button', { name: 'מלבן' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'עיגול' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'מדידת מרחק' }).hasAttribute('disabled')).toBe(false);
  });

  it('turns measuring off when it is not possible', () => {
    render(<MapToolbar {...base} measureDisabled />);
    expect(screen.getByRole('button', { name: 'מדידת מרחק' }).hasAttribute('disabled')).toBe(true);
  });
});
