import { fireEvent, render, screen } from '@testing-library/react';
import type { MissionPolygon } from '@trace/schemas';
import { describe, expect, it, vi } from 'vitest';
import { NextWaveNotice } from './NextWaveNotice';

const polygon = (status: MissionPolygon['status']) => ({ status }) as MissionPolygon;

describe('NextWaveNotice', () => {
  it('offers the next wave when few areas are free, and nothing before the first wave or while there are plenty', () => {
    const onPropose = vi.fn();
    const { rerender } = render(
      <NextWaveNotice polygons={[polygon('active'), polygon('active')]} canPropose onPropose={onPropose} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'הצע עוד אזורים' }));
    expect(onPropose).toHaveBeenCalled();
    rerender(<NextWaveNotice polygons={[]} canPropose onPropose={onPropose} />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(
      <NextWaveNotice
        polygons={[polygon('unassigned'), polygon('unassigned'), polygon('unassigned')]}
        canPropose
        onPropose={onPropose}
      />,
    );
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<NextWaveNotice polygons={[polygon('active')]} canPropose={false} onPropose={onPropose} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('goes away when dismissed', () => {
    render(<NextWaveNotice polygons={[polygon('active')]} canPropose onPropose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'לא עכשיו' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
