import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { useSmartSplit } from '../smartSplit';
import { WaveSummary } from './WaveSummary';

type Split = ReturnType<typeof useSmartSplit>;
const wave = { size: 9, total: 20, poaInWave: 0.4, poaLeft: 0.2, searchers: 6, freeAreas: 0 };
const area = { priority: 1 } as Split['kept'][number];

const split = (areas: Split['kept'], extra: Partial<NonNullable<Split['response']>> = {}) =>
  ({
    loading: false,
    askMore: vi.fn(),
    response: { status: 'ready', areas, leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 }, wave, ...extra },
  }) as unknown as Split;

describe('WaveSummary', () => {
  it('says what the wave covers, of the whole probability and of the zone, and asks for more', () => {
    const s = split([area]);
    render(<WaveSummary split={s} level={0.5} onLevel={vi.fn()} />);
    expect(screen.getByText(/מתוך 20 ב־50%/)).toBeTruthy();
    expect(screen.getByText(/40% מכלל ההסתברות, 67% מהאזור שנבחר/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'הצע עוד אזורים' }));
    expect(s.askMore).toHaveBeenCalled();
  });

  it('offers to widen the zone when nothing is left to propose in it', () => {
    const onLevel = vi.fn();
    render(<WaveSummary split={split([])} level={0.25} onLevel={onLevel} />);
    fireEvent.click(screen.getByRole('button', { name: 'הרחבה ל־50%' }));
    expect(onLevel).toHaveBeenCalledWith(0.5);
  });

  it('says the reserve is full when the free areas already cover the searchers, and lets the commander ask for more', () => {
    const full = split([], { wave: { ...wave, size: 0, freeAreas: 12 } });
    render(<WaveSummary split={full} level={0.75} onLevel={vi.fn()} />);
    expect(screen.getByText(/יש כבר 12 אזורים פנויים/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'הצע עוד אזורים' }));
    expect(full.askMore).toHaveBeenCalled();
  });
});
