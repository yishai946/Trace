import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapToolbar } from '.';

const base = {
  tool: 'select' as const,
  onToolChange: vi.fn(),
  terrain: { hillshade: true, contours: true, terrain3d: false },
  onTerrainChange: vi.fn(),
};

describe('MapToolbar', () => {
  it('has no add-sighting tool: adding is done from the map "+" menu', () => {
    render(<MapToolbar {...base} />);
    expect(screen.queryByRole('button', { name: 'הוסף תצפית' })).toBeNull();
  });

  it('keeps selection, drawing and the terrain layers', () => {
    render(<MapToolbar {...base} />);
    for (const name of ['בחירה', 'ציור פוליגון', 'הצללת תבליט', 'קווי גובה', 'תלת-ממד']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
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
