import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DivisionModes } from './DivisionModes';

describe('DivisionModes', () => {
  it('shows both ways with neither pressed until the commander chooses', () => {
    const onSmart = vi.fn();
    const onProbability = vi.fn();
    render(<DivisionModes mode={null} onSmart={onSmart} onProbability={onProbability} />);
    expect(screen.getByRole('button', { name: 'חלוקה חכמה' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'לפי הסתברות' })).toHaveAttribute('aria-pressed', 'false');
    expect(onSmart).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'חלוקה חכמה' }));
    expect(onSmart).toHaveBeenCalledOnce();
    expect(onProbability).not.toHaveBeenCalled();
  });
});
