import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapToolbar } from '.';

describe('MapToolbar', () => {
  it('is not shown when no area is being created', () => {
    const { container } = render(<MapToolbar tool="select" onToolChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('while measuring offers only cancel, so a touch user can leave', () => {
    const onToolChange = vi.fn();
    render(<MapToolbar tool="measure" onToolChange={onToolChange} />);
    expect(screen.queryByRole('button', { name: 'ציור חופשי' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onToolChange).toHaveBeenCalledWith('select');
  });

  it('offers freehand, rectangle and circle drawing, with the current one pressed', () => {
    render(<MapToolbar tool="polygon" onToolChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'ציור חופשי' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'ציור מריבוע' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'ציור מעיגול' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('has no selection, measuring or terrain tools: they live elsewhere', () => {
    render(<MapToolbar tool="polygon" onToolChange={vi.fn()} />);
    for (const name of ['בחירה', 'מדידת מרחק', 'הצללת תבליט', 'קווי גובה', 'תלת-ממד']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it.each([
    ['ציור מריבוע', 'rectangle'],
    ['ציור מעיגול', 'circle'],
  ] as const)('%s switches the drawing mode', (name, tool) => {
    const onToolChange = vi.fn();
    render(<MapToolbar tool="polygon" onToolChange={onToolChange} />);
    fireEvent.click(screen.getByRole('button', { name }));
    expect(onToolChange).toHaveBeenCalledWith(tool);
  });

  it('keeps the drawing mode when the pressed one is pressed again', () => {
    const onToolChange = vi.fn();
    render(<MapToolbar tool="circle" onToolChange={onToolChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'ציור מעיגול' }));
    expect(onToolChange).not.toHaveBeenCalledWith('select');
  });

  it('cancel returns to the normal mode', () => {
    const onToolChange = vi.fn();
    render(<MapToolbar tool="rectangle" onToolChange={onToolChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onToolChange).toHaveBeenCalledWith('select');
  });
});
